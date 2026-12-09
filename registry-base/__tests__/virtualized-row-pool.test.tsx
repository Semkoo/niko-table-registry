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

function renderTable(placeholderRows = true) {
  const view = render(
    <DataTableRoot data={rows} columns={columns}>
      <DataTable height={400}>
        <DataTableVirtualizedHeader />
        <DataTableVirtualizedBody
          estimateSize={ROW}
          fixedRowHeight
          placeholderRows={placeholderRows}
        />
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

/** A long step brings rows in as stand-ins: let them all turn real. */
async function settlePlaceholders() {
  for (let i = 0; i < 20; i++)
    await act(() => new Promise(resolve => setTimeout(resolve, 20)))
}

const topSpacer = (scroller: HTMLElement) =>
  parseFloat(
    scroller.querySelector<HTMLElement>("tbody > tr:first-child td")!.style
      .height,
  )
const offsetOf = (tr: HTMLElement) =>
  Number(tr.style.transform.match(/-?[\d.]+/)?.[0] ?? 0)

describe("DataTableVirtualizedBody row slots", () => {
  it("hands a row's <tr> to the next row instead of replacing it", async () => {
    const { scroller, bodyRows } = renderTable()
    const first = bodyRows().find(tr => tr.dataset.index === "0")!

    scrollTo(scroller, 60 * ROW, true)
    await settlePlaceholders()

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

  describe("stand-in rows on a fast scroll", () => {
    const standIns = (trs: HTMLElement[]) =>
      trs.filter(tr => tr.hasAttribute("data-placeholder"))

    it("a long step shows stand-ins, hidden from screen readers, then real rows", async () => {
      const { scroller, bodyRows } = renderTable()
      scrollTo(scroller, 60 * ROW, true)

      const waiting = standIns(bodyRows())
      expect(waiting.length).toBeGreaterThan(0)
      for (const tr of waiting) {
        expect(tr.getAttribute("aria-hidden")).toBe("true")
        expect(tr.dataset.rowId).toBeUndefined()
        expect(tr.textContent).toBe("")
      }
      // Same <tr> keeps its slot: turning real changes cells, not rows.
      const kept = waiting[0]!
      await settlePlaceholders()
      expect(standIns(bodyRows())).toHaveLength(0)
      expect(kept.isConnected).toBe(true)
      expect(kept.textContent).toBe(`Row ${kept.dataset.index}`)
    })

    it("a short step renders real rows straight away", async () => {
      const { scroller, bodyRows } = renderTable()
      // Past the top overscan, so a step brings in rows the window lacked.
      scrollTo(scroller, 60 * ROW, true)
      await settlePlaceholders()
      const before = new Set(bodyRows().map(tr => tr.dataset.index))
      scrollTo(scroller, 63 * ROW, true)
      const trs = bodyRows()
      expect(trs.some(tr => !before.has(tr.dataset.index))).toBe(true)
      expect(standIns(trs)).toHaveLength(0)
    })

    it("placeholderRows={false} never renders stand-ins", () => {
      const { scroller, bodyRows } = renderTable(false)
      scrollTo(scroller, 60 * ROW, true)
      expect(standIns(bodyRows())).toHaveLength(0)
    })
  })
})
