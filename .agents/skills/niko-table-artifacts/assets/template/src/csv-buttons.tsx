import { useEffect, useState } from "react"
import { Check, Copy, Download } from "lucide-react"
import { useDataTable } from "@/components/niko-table/core/data-table-context"
import {
  escapeCsvValue,
  exportTableToCSV,
} from "@/components/niko-table/filters/table-export-button"
import type {
  DataTableInstance,
  DataTableRow,
} from "@/components/niko-table/types"
import { Button } from "@/components/ui/button"

// CSV export for artifacts: the claude.ai viewer blocks normal downloads, so
// `DataTableExportButton` does nothing there. Use these inside DataTableRoot.

type Row = Record<string, unknown>
type Downloads = {
  save: (file: { filename: string; data: string }) => Promise<unknown>
}
declare global {
  interface Window {
    claude?: { use?: (name: string) => Promise<unknown> }
  }
}

/** Every row that passes the filters, on all pages, in the order on screen. */
function toCsv(table: DataTableInstance<Row>): string {
  const columns = table.getVisibleLeafColumns().filter(c => c.accessorFn)
  const records = (rows: DataTableRow<Row>[]): DataTableRow<Row>[] =>
    rows.flatMap(row => [
      ...(row.getIsGrouped?.() ? [] : [row]),
      ...records(row.subRows),
    ])
  return [
    columns.map(c => escapeCsvValue(c.columnDef.meta?.label ?? c.id)),
    ...records(table.getSortedRowModel().rows).map(row =>
      columns.map(c => escapeCsvValue(row.getValue(c.id))),
    ),
  ]
    .map(cells => cells.join(","))
    .join("\n")
}

/** Copies the rows, ready to paste into a spreadsheet file. Works everywhere. */
export function CopyCsvButton() {
  const { table } = useDataTable<Row>()
  const [label, setLabel] = useState("Copy CSV")

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(toCsv(table))
      setLabel("Copied")
    } catch {
      setLabel("Copy failed")
    }
    setTimeout(() => setLabel("Copy CSV"), 2000)
  }

  return (
    <Button variant="outline" size="sm" onClick={copy}>
      {label === "Copied" ? <Check /> : <Copy />}
      <span aria-live="polite">{label}</span>
    </Button>
  )
}

/**
 * Saves a .csv file. In claude.ai the artifact must declare the `downloads`
 * capability; without it this button stays hidden.
 */
export function DownloadCsvButton({ filename }: { filename: string }) {
  const { table } = useDataTable<Row>()
  const [downloads, setDownloads] = useState<Downloads | null>(null)
  const [hasFailed, setHasFailed] = useState(false)
  // The file opened on its own, not in a viewer: a normal download works.
  const isOwnPage = window.self === window.top && !window.claude

  useEffect(() => {
    void window.claude
      ?.use?.("downloads")
      .then(api => setDownloads(api as Downloads | null))
      .catch(() => setDownloads(null))
  }, [])

  if (!isOwnPage && !downloads) return null

  const download = async () => {
    setHasFailed(false)
    if (!downloads) {
      exportTableToCSV(table, { filename, useHeaderLabels: true })
      return
    }
    try {
      // The byte order mark keeps accents right in Excel.
      await downloads.save({
        filename: `${filename}.csv`,
        data: `\uFEFF${toCsv(table)}`,
      })
    } catch (error) {
      // "declined": the reader said no, which is not a failure.
      setHasFailed((error as { code?: string }).code !== "declined")
    }
  }

  return (
    <Button variant="outline" size="sm" onClick={download}>
      <Download />
      <span aria-live="polite">
        {hasFailed ? "Download failed" : "Download CSV"}
      </span>
    </Button>
  )
}
