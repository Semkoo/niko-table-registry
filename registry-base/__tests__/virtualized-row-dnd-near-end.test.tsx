/**
 * The row being dragged stays mounted outside the virtual window (#411), but
 * it must not count as the window's last row: dragging the last row and
 * scrolling back up is not "near the end", so `onNearEnd` must not fire.
 */
import { act, fireEvent, render, waitFor } from "@testing-library/react"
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

const ROW_HEIGHT = 34

const makeRows = (count: number): Row[] =>
  Array.from({ length: count }, (_, i) => ({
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

function Harness({ data, onNearEnd }: { data: Row[]; onNearEnd: () => void }) {
  return (
    <DataTableRoot data={data} columns={columns} getRowId={r => r.id}>
      <DataTableRowDndProvider data={data} onReorder={() => {}}>
        <DataTable height={600}>
          <DataTableVirtualizedHeader />
          <DataTableVirtualizedDndBody
            estimateSize={ROW_HEIGHT}
            overscan={5}
            prefetchThreshold={10}
            onNearEnd={onNearEnd}
          />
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

describe("DataTableVirtualizedDndBody onNearEnd while dragging", () => {
  beforeAll(() => {
    vi.spyOn(
      HTMLTableRowElement.prototype,
      "getBoundingClientRect",
    ).mockReturnValue({ height: ROW_HEIGHT, width: 800 } as DOMRect)
  })
  afterAll(() => vi.restoreAllMocks())

  it("ignores the dragged row when deciding the window is near the end", async () => {
    const onNearEnd = vi.fn()
    const { container, rerender } = render(
      <Harness data={makeRows(300)} onNearEnd={onNearEnd} />,
    )

    // At the real end: fires once.
    scrollTo(container, ROW_HEIGHT * 300)
    await waitFor(() => expect(onNearEnd).toHaveBeenCalledTimes(1))

    // Pick up the last row, scroll back to the top while dragging.
    const handle = rowEl(container, "row-299")!.querySelector("button")!
    act(() => {
      handle.focus()
      fireEvent.keyDown(handle, { code: "Space", key: " " })
    })
    scrollTo(container, 0)
    expect(rowEl(container, "row-299")).not.toBeNull()
    expect(rowEl(container, "row-150")).toBeNull()

    // New rows arrive while the top of the list is in view: not near the end.
    rerender(<Harness data={makeRows(305)} onNearEnd={onNearEnd} />)
    expect(onNearEnd).toHaveBeenCalledTimes(1)

    // The real end still fires once the drag is over.
    await act(() => new Promise(resolve => setTimeout(resolve, 0)))
    act(() => {
      fireEvent.keyDown(handle, { code: "Escape", key: "Escape" })
    })
    scrollTo(container, ROW_HEIGHT * 305)
    await waitFor(() => expect(onNearEnd).toHaveBeenCalledTimes(2))
  })
})
