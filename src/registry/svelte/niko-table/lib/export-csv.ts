/** Writes a table to a CSV file. */
import type { RowData } from "@tanstack/svelte-table"
import type { DataTableInstance, DataTableRow } from "../types.js"

/**
 * Characters that make a spreadsheet treat a cell as a live formula.
 *
 * Excel, LibreOffice Calc and Google Sheets all evaluate a cell beginning with
 * one of these, so an exported value like `=cmd|'/c calc'!A1` becomes
 * executable content when the file is opened. Table rows are arbitrary
 * application data, so anyone who can write a record can reach the export.
 *
 * `-` is handled separately: see {@link neutralizeFormula}.
 */
const FORMULA_TRIGGER_PATTERN = /^[=+@\t\r]/

/**
 * Whether a string is just a number, commas and surrounding space aside.
 *
 * `Number` rejects anything with an operator in it, so `-2+3` is not numeric
 * while `-1,234.56` is.
 */
function isNumericLiteral(str: string): boolean {
  const cleaned = str.replace(/[,\s]/g, "")
  return cleaned !== "" && Number.isFinite(Number(cleaned))
}

/**
 * Prefix a value a spreadsheet would evaluate with an apostrophe, which every
 * major spreadsheet reads as "treat the rest as literal text" and does not
 * render in the cell. Applied before quoting so the apostrophe is inside the
 * quoted field.
 *
 * A leading `-` is only neutralised when the value is NOT a number. Treating
 * every `-` as hostile is the common advice, and it is wrong for tabular data:
 * negative amounts are ordinary here, and prefixing them writes `'-5.00` into
 * the file. That is visibly wrong to a reader and, worse, silently wrong to any
 * importer reading the export back: a column of negatives returns as text.
 * `-2+3+cmd|'/c calc'!A1` is not a number and is still neutralised, so the
 * carve-out costs nothing in safety.
 */
function neutralizeFormula(str: string): string {
  if (FORMULA_TRIGGER_PATTERN.test(str)) return `'${str}`
  if (str.startsWith("-") && !isNumericLiteral(str)) return `'${str}`
  return str
}

/**
 * Encode one value as a CSV field: formula-neutralised, quoted when it carries
 * a separator, quote or newline. `exportTableToCSV` applies it to every header
 * and cell.
 */
export function escapeCsvValue(value: unknown): string {
  if (value === null || value === undefined) return ""

  if (value instanceof Date) {
    // `toISOString` throws on an invalid date, which would stop the export.
    return Number.isNaN(value.getTime()) ? "" : `"${value.toISOString()}"`
  }

  if (Array.isArray(value)) {
    // Neutralised too: quoting is for CSV parsing, not formula prevention.
    // A spreadsheet still evaluates a quoted field that opens with `=`.
    const joined = neutralizeFormula(value.map(String).join(", "))
    return `"${joined.replace(/"/g, '""')}"`
  }

  if (typeof value === "boolean") return value ? "true" : "false"
  if (typeof value === "number") return String(value)

  // Plain object: JSON-encode rather than letting `String(obj)` produce
  // the useless "[object Object]". Falls through on cyclic refs.
  if (typeof value === "object") {
    try {
      const json = JSON.stringify(value)
      return `"${json.replace(/"/g, '""')}"`
    } catch {
      // Cyclic / non-serializable: drop through to the String() path.
    }
  }

  // Default: treat as string, neutralise formulas, then escape quotes
  const str = neutralizeFormula(String(value))
  // Wrap in quotes if the value contains commas, quotes, or line breaks
  // (a lone \r also ends a row in Excel)
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export interface ExportTableToCSVOptions {
  /** Without `.csv`. */
  filename?: string
  /** Ids of columns to leave out. */
  excludeColumns?: readonly string[]
  onlySelected?: boolean
  /** Name the columns by their `meta.label`, not their id. */
  useHeaderLabels?: boolean
}

export interface TableExportButtonProps extends ExportTableToCSVOptions {
  variant?:
    "default" | "destructive" | "outline" | "secondary" | "ghost" | "link"
  size?: "default" | "sm" | "lg" | "icon"
  showIcon?: boolean
}

/**
 * Downloads the table as a CSV file: every filtered row on every page, in sort
 * order, whatever is expanded, with the visible columns as on screen.
 *
 * @example
 * exportTableToCSV(table, { filename: "users", onlySelected: true })
 */
export function exportTableToCSV<TData extends RowData>(
  table: DataTableInstance<TData>,
  opts: ExportTableToCSVOptions = {},
): void {
  const {
    filename = "table",
    excludeColumns = [],
    onlySelected = false,
    useHeaderLabels = false,
  } = opts

  // The visible columns in the order on screen (pinned start, middle, pinned
  // end), so a hidden column never lands in the file. Data columns only:
  // display columns (select, actions) have no value and would export as
  // empty columns. Then drop the excluded ones.
  const visibleColumns = [
    ...table.getStartVisibleLeafColumns(),
    ...table.getCenterVisibleLeafColumns(),
    ...table.getEndVisibleLeafColumns(),
  ]
  // `groupedColumnMode: "remove"` hides the grouped columns and shows their
  // value only on the group rows, which are not exported: put them back in
  // front, or the group value would be nowhere in the file. A grouped column
  // the user hid stays out.
  const removedGroupColumns =
    table.options.groupedColumnMode === "remove"
      ? (table.atoms.grouping?.get() ?? [])
          .map(id => table.getColumn(id))
          .filter(
            (column): column is NonNullable<typeof column> =>
              column !== undefined &&
              !visibleColumns.includes(column) &&
              table.atoms.columnVisibility?.get()[column.id] !== false,
          )
      : []
  const columns = [...removedGroupColumns, ...visibleColumns]
    .filter(column => column.accessorFn !== undefined)
    .filter(column => !excludeColumns.includes(column.id))

  const headerRow = columns
    .map(({ id, columnDef }) =>
      escapeCsvValue((useHeaderLabels && columnDef.meta?.label) || id),
    )
    .join(",")

  // Walk the sorted model's tree (the expanded and paginated models leave out
  // closed rows and other pages), keep each data row before its children, and
  // skip group rows, which are not records.
  const rows: DataTableRow<TData>[] = []
  const collect = (level: DataTableRow<TData>[]) => {
    for (const row of level) {
      if (!row.getIsGrouped?.() && (!onlySelected || row.getIsSelected())) {
        rows.push(row)
      }
      collect(row.subRows)
    }
  }
  collect(table.getSortedRowModel().rows)

  const dataRows = rows.map(row =>
    columns.map(({ id }) => escapeCsvValue(row.getValue(id))).join(","),
  )

  const csvContent = [headerRow, ...dataRows].join("\n")

  // The byte order mark tells Excel the file is UTF-8, so accents survive.
  const blob = new Blob(["\uFEFF", csvContent], {
    type: "text/csv;charset=utf-8;",
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.setAttribute("href", url)
  link.setAttribute("download", `${filename}.csv`)
  link.style.visibility = "hidden"
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
