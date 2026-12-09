/**
 * While a row is dragged in a virtualized row DnD table, the virtualizer must
 * keep that row mounted, even when (auto-)scroll carries the window past it.
 * Otherwise nothing is drawn under the pointer (#411). The rows around it keep
 * their true offsets, so the spacers must fill every gap.
 */
import { act, fireEvent, render } from "@testing-library/react"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

import {
  DataTableRowDndProvider,
  DataTableRowDragHandle,
} from "@/components/niko-table/components/data-table-row-dnd"
import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTableVirtualizedDndBody } from "@/components/niko-table/core/data-table-virtualized-row-dnd-structure"
import { DataTableVirtualizedHeader } from "@/components/niko-table/core/data-table-virtualized-structure"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; label: string }

const data: Row[] = Array.from({ length: 300 }, (_, i) => ({
  id: `row-${i}`,
  label: `Row ${i}`,
}))

const columns: DataTableColumnDef<Row>[] = [
  {
    id: "drag",
    header: "",
    size: 40,
    cell: ({ row }) => <DataTableRowDragHandle rowId={row.id} />,
  },
  { id: "label", accessorKey: "label", header: "Label" },
]

function Harness() {
  return (
    <DataTableRoot data={data} columns={columns} getRowId={r => r.id}>
      <DataTableRowDndProvider data={data} onReorder={() => {}}>
        <DataTable height={600}>
          <DataTableVirtualizedHeader />
          <DataTableVirtualizedDndBody estimateSize={34} overscan={5} />
        </DataTable>
      </DataTableRowDndProvider>
    </DataTableRoot>
  )
}

function scrollTo(container: HTMLElement, top: number) {
  const scroller = container.querySelector<HTMLElement>(
    '[data-slot="table-container"]',
  )!
  Object.defineProperty(scroller, "scrollTop", {
    configurable: true,
    get: () => top,
  })
  act(() => {
    fireEvent.scroll(scroller)
  })
}

const rowEl = (container: HTMLElement, id: string) =>
  container.querySelector(`tr[data-row-id="${id}"]`)

describe("DataTableVirtualizedDndBody active row", () => {
  // jsdom has no layout: give every row the estimated height.
  beforeAll(() => {
    vi.spyOn(
      HTMLTableRowElement.prototype,
      "getBoundingClientRect",
    ).mockReturnValue({ height: 34, width: 800 } as DOMRect)
  })
  afterAll(() => vi.restoreAllMocks())

  it("keeps the dragged row mounted when the window scrolls past it", async () => {
    const { container } = render(<Harness />)
    const handle = rowEl(container, "row-0")!.querySelector("button")!

    // Keyboard drag: Space picks the row up.
    act(() => {
      handle.focus()
      fireEvent.keyDown(handle, { code: "Space", key: " " })
    })

    scrollTo(container, 34 * 200)

    expect(rowEl(container, "row-200")).not.toBeNull()
    expect(rowEl(container, "row-0")).not.toBeNull()
    // A row between them is not rendered.
    expect(rowEl(container, "row-100")).toBeNull()

    // Spacers + rows still add up to the full list height.
    const body = container.querySelector("tbody")!
    const spacerHeights = Array.from(body.querySelectorAll("tr"))
      .filter(tr => !tr.hasAttribute("data-row-id"))
      .reduce((sum, tr) => sum + (parseFloat(tr.style.height) || 0), 0)
    const rendered = body.querySelectorAll("tr[data-row-id]").length
    expect(spacerHeights + rendered * 34).toBe(300 * 34)

    // Escape cancels; the row leaves once the drag is over. (The keyboard
    // sensor starts listening for keys on the next tick.)
    await act(() => new Promise(resolve => setTimeout(resolve, 0)))
    act(() => {
      fireEvent.keyDown(handle, { code: "Escape", key: "Escape" })
    })
    expect(rowEl(container, "row-0")).toBeNull()
  })
})
