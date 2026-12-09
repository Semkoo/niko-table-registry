import { act, fireEvent, render } from "@testing-library/react"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import {
  DataTableVirtualizedBody,
  DataTableVirtualizedHeader,
} from "@/components/niko-table/core/data-table-virtualized-structure"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; label: string }

const ROW = 40
// Rendered row height: fractional, as in Firefox and Safari; the
// virtualizer's measurements stay whole pixels.
const RENDERED = 40.4
const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "label", header: "Label" },
]
const rows: Row[] = Array.from({ length: 1000 }, (_, i) => ({
  id: `row-${i}`,
  label: `Row ${i}`,
}))

// jsdom has no layout: give the scroll box a height so the virtualizer has
// a visible range.
const restore: Array<() => void> = []
beforeAll(() => {
  for (const prop of ["offsetHeight", "offsetWidth"] as const) {
    const original = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      prop,
    )
    Object.defineProperty(HTMLElement.prototype, prop, {
      configurable: true,
      get(this: HTMLElement) {
        return this.dataset.slot === "table-container" ? 400 : 0
      },
    })
    restore.push(() => {
      if (original) Object.defineProperty(HTMLElement.prototype, prop, original)
    })
  }
})
beforeAll(() => {
  const original = HTMLTableRowElement.prototype.getBoundingClientRect
  HTMLTableRowElement.prototype.getBoundingClientRect = function (
    this: HTMLTableRowElement,
  ) {
    if (this.dataset.index === undefined) return original.call(this)
    return new DOMRect(0, 0, 0, RENDERED)
  }
  restore.push(() => {
    HTMLTableRowElement.prototype.getBoundingClientRect = original
  })
})
afterAll(() => restore.forEach(fn => fn()))

function renderTable() {
  const view = render(
    <DataTableRoot data={rows} columns={columns}>
      <DataTable height={400}>
        <DataTableVirtualizedHeader />
        <DataTableVirtualizedBody estimateSize={ROW} fixedRowHeight />
      </DataTable>
    </DataTableRoot>,
  )
  const scroller = view.container.querySelector<HTMLElement>(
    '[data-slot="table-container"]',
  )!
  const bodyRows = () => [
    ...view.container.querySelectorAll<HTMLElement>("tbody tr[data-index]"),
  ]
  return { scroller, bodyRows }
}

function scrollTo(scroller: HTMLElement, top: number, wheel: boolean) {
  act(() => {
    if (wheel) fireEvent.wheel(scroller, { deltaY: top - scroller.scrollTop })
    scroller.scrollTop = top
    fireEvent.scroll(scroller)
  })
}

const topSpacer = (scroller: HTMLElement) =>
  parseFloat(
    scroller.querySelector<HTMLElement>("tbody > tr:first-child td")!.style
      .height,
  )
const offsetOf = (tr: HTMLElement) =>
  Number(tr.style.transform.match(/-?[\d.]+/)?.[0] ?? 0)

describe("DataTableVirtualizedBody row slots", () => {
  it("hands a row's <tr> to the next row instead of replacing it", () => {
    const { scroller, bodyRows } = renderTable()
    const first = bodyRows().find(tr => tr.dataset.index === "0")!

    scrollTo(scroller, 60 * ROW, true)

    expect(first.isConnected).toBe(true)
    expect(first.dataset.index).not.toBe("0")
    expect(first.dataset.rowId).toBe(`row-${first.dataset.index}`)
    expect(first.textContent).toBe(`Row ${first.dataset.index}`)
  })

  it("keeps DOM order while the wheel scrolls and places rows by index", () => {
    const { scroller, bodyRows } = renderTable()
    scrollTo(scroller, 10 * ROW, true)
    scrollTo(scroller, 60 * ROW, true)

    const trs = bodyRows()
    const indexes = trs.map(tr => Number(tr.dataset.index))
    expect(indexes).not.toEqual([...indexes].sort((a, b) => a - b))
    // Each row's layout slot (the rendered rows above it in the DOM) plus
    // its offset is where it would sit in index order.
    const first = Math.min(...indexes)
    expect(topSpacer(scroller)).toBe(first * ROW)
    trs.forEach((tr, position) => {
      expect(position * RENDERED + offsetOf(tr)).toBeCloseTo(
        (Number(tr.dataset.index) - first) * RENDERED,
      )
    })
    expect(new Set(indexes).size).toBe(indexes.length)
  })

  it("puts rows back in index order when the wheel stops", async () => {
    const { scroller, bodyRows } = renderTable()
    scrollTo(scroller, 10 * ROW, true)
    scrollTo(scroller, 60 * ROW, true)
    await act(() => new Promise(resolve => setTimeout(resolve, 200)))

    const trs = bodyRows()
    const indexes = trs.map(tr => Number(tr.dataset.index))
    expect(indexes).toEqual([...indexes].sort((a, b) => a - b))
    expect(trs.every(tr => tr.style.transform === "")).toBe(true)
  })

  it("keeps index order for scrolls that are not the wheel", () => {
    const { scroller, bodyRows } = renderTable()
    scrollTo(scroller, 60 * ROW, false)

    const indexes = bodyRows().map(tr => Number(tr.dataset.index))
    expect(indexes).toEqual([...indexes].sort((a, b) => a - b))
  })
})
