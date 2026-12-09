/**
 * A pooled <tr> is measured again under each row index it shows. The
 * virtualizer keeps one cache entry per index it measured and drops an entry
 * only when its node leaves the page, which a pooled <tr> never does: the
 * body must drop the old entry itself, or the cache grows with every row
 * scrolled past.
 */
import { act, fireEvent, render } from "@testing-library/react"
import { afterAll, beforeAll, expect, it, vi } from "vitest"

import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import {
  DataTableVirtualizedBody,
  DataTableVirtualizedHeader,
} from "@/components/niko-table/core/data-table-virtualized-structure"
import type { DataTableColumnDef } from "@/components/niko-table/types"

const instances: { elementsCache: Map<unknown, Element> }[] = []
vi.mock("@tanstack/react-virtual", async importOriginal => {
  const actual =
    await importOriginal<typeof import("@tanstack/react-virtual")>()
  return {
    ...actual,
    useVirtualizer: ((options: never) => {
      const virtualizer = actual.useVirtualizer(options)
      if (!instances.includes(virtualizer)) instances.push(virtualizer)
      return virtualizer
    }) as typeof actual.useVirtualizer,
  }
})

type Row = { id: string; label: string }
const ROW = 40
const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "label", header: "Label" },
]
const rows: Row[] = Array.from({ length: 5000 }, (_, i) => ({
  id: `row-${i}`,
  label: `Row ${i}`,
}))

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
    return new DOMRect(0, 0, 0, ROW)
  }
  restore.push(() => {
    HTMLTableRowElement.prototype.getBoundingClientRect = original
  })
})
afterAll(() => restore.forEach(fn => fn()))

it("keeps the measurement cache bounded by the rows on the page", async () => {
  const view = render(
    <DataTableRoot data={rows} columns={columns}>
      <DataTable height={400}>
        <DataTableVirtualizedHeader />
        <DataTableVirtualizedBody estimateSize={ROW} />
      </DataTable>
    </DataTableRoot>,
  )
  const scroller = view.container.querySelector<HTMLElement>(
    '[data-slot="table-container"]',
  )!
  // Small wheel steps through 2,000 rows: real rows, measured at each index.
  for (let top = 0; top <= 2000 * ROW; top += 5 * ROW) {
    act(() => {
      fireEvent.wheel(scroller, { deltaY: 5 * ROW })
      scroller.scrollTop = top
      fireEvent.scroll(scroller)
    })
  }
  await act(() => new Promise(resolve => setTimeout(resolve, 300)))

  const measured = view.container.querySelectorAll("tbody tr[data-index]")
  const cache = instances.at(-1)!.elementsCache
  expect(measured.length).toBeGreaterThan(0)
  expect(cache.size).toBeLessThanOrEqual(measured.length)
})
