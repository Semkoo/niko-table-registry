/**
 * Row drag-and-drop must reorder `data` by the dragged rows' ids, not by
 * their position on screen: once rows are filtered or sorted, screen order
 * and data order differ.
 */
import { render } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import type { DragEndEvent } from "@dnd-kit/core"
import { DataTableRowDndProvider } from "@/components/niko-table/components/data-table-row-dnd"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import type { DataTableColumnDef } from "@/components/niko-table/types"

// Capture the provider's drag-end handler instead of simulating a pointer drag.
let onDragEnd: ((e: DragEndEvent) => void) | undefined
vi.mock("@dnd-kit/core", async importOriginal => ({
  ...(await importOriginal<typeof import("@dnd-kit/core")>()),
  DndContext: (props: {
    onDragEnd: (e: DragEndEvent) => void
    children: React.ReactNode
  }) => {
    onDragEnd = props.onDragEnd
    return props.children
  },
}))

type Row = { id: string; name: string; status: string }

const data: Row[] = [
  { id: "a", name: "A", status: "Open" },
  { id: "b", name: "B", status: "Done" },
  { id: "c", name: "C", status: "Open" },
  { id: "d", name: "D", status: "Done" },
]

const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "name", header: "Name" },
  { accessorKey: "status", header: "Status" },
]

const drag = (activeId: string, overId: string) =>
  onDragEnd!({
    active: { id: activeId },
    over: { id: overId },
  } as unknown as DragEndEvent)

describe("row DnD reorder", () => {
  it("moves the dragged rows when the table is filtered", () => {
    const onReorder = vi.fn()
    render(
      <DataTableRoot
        data={data}
        columns={columns}
        getRowId={r => r.id}
        config={{ enableFilters: true }}
        state={{ columnFilters: [{ id: "status", value: "Done" }] }}
      >
        <DataTableRowDndProvider data={data} onReorder={onReorder}>
          {null}
        </DataTableRowDndProvider>
      </DataTableRoot>,
    )
    // Visible rows are B, D. Drag D onto B.
    drag("d", "b")
    expect(onReorder.mock.calls[0]![0].map((r: Row) => r.id)).toEqual([
      "a",
      "d",
      "b",
      "c",
    ])
  })

  it("moves the dragged rows when the table is sorted", () => {
    const onReorder = vi.fn()
    render(
      <DataTableRoot
        data={data}
        columns={columns}
        getRowId={r => r.id}
        config={{ enableSorting: true }}
        state={{ sorting: [{ id: "name", desc: true }] }}
      >
        <DataTableRowDndProvider data={data} onReorder={onReorder}>
          {null}
        </DataTableRowDndProvider>
      </DataTableRoot>,
    )
    // Visible order is D, C, B, A. Drag A (last on screen) onto C.
    drag("a", "c")
    expect(onReorder.mock.calls[0]![0].map((r: Row) => r.id)).toEqual([
      "b",
      "c",
      "a",
      "d",
    ])
  })
})
