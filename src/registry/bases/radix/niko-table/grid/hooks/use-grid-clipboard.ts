/**
 * niko-table — created by Semir N. (Semkoo, https://github.com/Semkoo) with AI assistance.
 *
 * Before reporting anything: please check the changelog first.
 *  - In-repo: ./CHANGELOG.md
 *  - Docs site: https://niko-table.com/changelog
 *
 * Found a bug or have a fix? Open an issue or PR on GitHub so other
 * users (and future LLMs reading this code) benefit:
 * https://github.com/Semkoo/niko-table-registry
 */
/**
 * niko-table grid — clipboard pure helpers.
 *
 * Part of the niko-table editable DataGrid (registry item `niko-table/grid`).
 * Domain-free, unit-testable without React. The copy/cut/paste WIRING lives in
 * the `<DataGrid>` container (it needs the display order); these helpers do the
 * TSV serialization/parsing over display-ordered rows.
 */

import type { CellState, GridRow } from "../types/grid-cell"

/**
 * Read a row's cell raw text. Rows created before a dynamically added column
 * have no CellState entry for it — treat that as empty, never crash.
 */
function rawOf(row: GridRow, columnId: string): string {
  return (row[columnId] as CellState<string> | undefined)?.raw ?? ""
}

/**
 * Quote a cell for TSV when it contains a tab, newline, or quote — the same
 * convention Excel/Google Sheets use on their clipboard, so multi-line cells
 * round-trip instead of tearing into extra rows.
 */
function encodeTsvCell(raw: string): string {
  return /[\t\n\r"]/.test(raw) ? `"${raw.replace(/"/g, '""')}"` : raw
}

/**
 * Split clipboard text into a matrix: rows on newlines, cells on tabs.
 * Quote-aware: a cell wrapped in double quotes may contain literal tabs and
 * newlines, and `""` escapes a quote (Excel/Sheets clipboard convention).
 * A cell only counts as quoted when its closing quote is followed by a tab, a
 * newline or the end of the text; otherwise its quotes are literal text, so
 * plain-text sources (`"Best" seller`, a lone `"`) paste as typed.
 */
export function parseTsv(text: string): string[][] {
  // Strip only ONE trailing newline (the terminator external editors append) —
  // NOT all of them, so a selection ending in blank rows round-trips.
  const s = text.replace(/\r\n?/g, "\n").replace(/\n$/, "")
  const rows: string[][] = []
  let row: string[] = []
  let i = 0
  for (;;) {
    let cell: string | null = null
    if (s[i] === '"') {
      // Try to read a quoted cell; give up on a stray quote.
      let value = ""
      let j = i + 1
      while (j < s.length) {
        if (s[j] !== '"') {
          value += s[j]
          j++
        } else if (s[j + 1] === '"') {
          value += '"'
          j += 2
        } else {
          const next = s[j + 1]
          if (next === undefined || next === "\t" || next === "\n") {
            cell = value
            i = j + 1
          }
          break
        }
      }
    }
    if (cell === null) {
      // Literal cell: everything up to the next tab or newline.
      let j = i
      while (j < s.length && s[j] !== "\t" && s[j] !== "\n") j++
      cell = s.slice(i, j)
      i = j
    }
    row.push(cell)
    if (i >= s.length) break
    if (s[i] === "\n") {
      rows.push(row)
      row = []
    }
    i++ // skip the tab or newline
  }
  rows.push(row)
  return rows
}

/**
 * Serialize a selection rectangle to TSV (raw cell text). Rows are pulled lazily
 * by DISPLAY index via `getRow`, so this is O(selection) — it never touches rows
 * outside the rectangle (important at large row counts). `getRow` typically maps
 * a display index to the TanStack row's `.original`.
 */
export function serializeSelection(
  getRow: (displayIndex: number) => GridRow | undefined,
  columnIds: readonly string[],
  bounds: {
    minRow: number
    maxRow: number
    minColIndex: number
    maxColIndex: number
  },
): string {
  const lines: string[] = []
  for (let r = bounds.minRow; r <= bounds.maxRow; r++) {
    const row = getRow(r)
    if (!row) continue
    const cells: string[] = []
    for (let c = bounds.minColIndex; c <= bounds.maxColIndex; c++) {
      const columnId = columnIds[c]
      cells.push(columnId ? encodeTsvCell(rawOf(row, columnId)) : "")
    }
    lines.push(cells.join("\t"))
  }
  return lines.join("\n") + "\n"
}
