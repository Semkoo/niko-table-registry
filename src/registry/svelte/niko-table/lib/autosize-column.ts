import type { RowData } from "@tanstack/svelte-table"
import type { DataTableHeader } from "../types.js"
import {
  DEFAULT_MAX_COLUMN_SIZE,
  DEFAULT_MIN_COLUMN_SIZE,
} from "./constants.js"

/** What a cell needs around its text, and a header with its buttons. */
const CELL_CHROME = 24
const HEADER_CHROME = 52

/**
 * The widest text in an element. A `Range` and not `scrollWidth`: that one is
 * never less than the cell's own width, so a column could only grow.
 */
function widestText(element: Element): number {
  const range = document.createRange()
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  let widest = 0
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim()) continue
    range.selectNodeContents(node)
    widest = Math.max(widest, range.getBoundingClientRect().width)
  }
  return widest
}

/** The least and the most this column can be. */
export function sizeLimits<TData extends RowData>(
  header: DataTableHeader<TData>,
) {
  const { minSize, maxSize } = header.column.columnDef
  return {
    min: minSize ?? DEFAULT_MIN_COLUMN_SIZE,
    max: maxSize ?? DEFAULT_MAX_COLUMN_SIZE,
  }
}

/** Fits a column to its text, in the rows that are on the page now. */
export function autosizeColumn<TData extends RowData>(
  header: DataTableHeader<TData>,
  handle: Element,
) {
  const { id } = header.column
  const cells = handle
    .closest('[data-slot="table"]')
    ?.querySelectorAll(`[data-col-id="${CSS.escape(id)}"]`)
  let content = 0
  for (const cell of cells ?? []) {
    content = Math.max(
      content,
      widestText(cell) + (cell.tagName === "TH" ? HEADER_CHROME : CELL_CHROME),
    )
  }
  if (content <= 0) return
  const { min, max } = sizeLimits(header)
  const width = Math.min(Math.max(Math.ceil(content), min), max)
  header
    .getContext()
    .table.setColumnSizing(sizes => ({ ...sizes, [id]: width }))
}
