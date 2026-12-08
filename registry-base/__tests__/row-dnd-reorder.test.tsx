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
import {
  TableDraggableRow,
  TableRowDragHandleContextProvider,
  TableRowDragHandle,
} from "@/components/niko-table/filters/table-row-dnd"
import type {
  DataTableColumnDef,
  DataTableRow,
} from "@/components/niko-table/types"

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

const sortableCalls = vi.hoisted(() => [] as string[])
const activatorCalls = vi.hoisted(() => [] as string[])
vi.mock("@dnd-kit/sortable", async importOriginal => ({
  ...(await importOriginal<typeof import("@dnd-kit/sortable")>()),
  useSortable: ({ id }: { id: string }) => {
    sortableCalls.push(id)
    return {
      transform: null,
      transition: undefined,
      setNodeRef: vi.fn(),
      setActivatorNodeRef: vi.fn(() => {
        activatorCalls.push(id)
      }),
      attributes: { role: "button", tabIndex: 0 },
      listeners: { onPointerDown: vi.fn() },
      isDragging: false,
    }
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
  it("throws when the drag handle is outside a draggable row", () => {
    expect(() => render(<TableRowDragHandle rowId="a" />)).toThrow(
      "TableRowDragHandle must be rendered inside TableDraggableRow or a virtualized draggable row.",
    )
  })

  it("provides sortable controls to handles through the row context", () => {
    sortableCalls.length = 0
    render(
      <TableRowDragHandleContextProvider
        rowId="a"
        attributes={{
          role: "button",
          tabIndex: 0,
          "aria-disabled": false,
          "aria-pressed": false,
          "aria-roledescription": "sortable",
          "aria-describedby": "DndDescribedBy-a",
        }}
        listeners={{ onPointerDown: vi.fn() }}
        setActivatorNodeRef={vi.fn()}
      >
        <td>
          <TableRowDragHandle rowId="a" />
        </td>
      </TableRowDragHandleContextProvider>,
    )

    expect(sortableCalls).toEqual([])
  })

  it("does not remount a second sortable registration when the drag handle remounts", () => {
    sortableCalls.length = 0
    activatorCalls.length = 0
    const row = {
      id: "a",
      index: 0,
      getIsSelected: () => false,
    } as unknown as DataTableRow<Row>

    const { rerender } = render(
      <TableDraggableRow row={row}>
        <td>
          <TableRowDragHandle rowId="a" />
        </td>
      </TableDraggableRow>,
    )

    expect(sortableCalls).toEqual(["a"])
    expect(activatorCalls).toEqual(["a"])

    rerender(<TableDraggableRow row={row}>{null}</TableDraggableRow>)
    rerender(
      <TableDraggableRow row={row}>
        <td>
          <TableRowDragHandle rowId="a" />
        </td>
      </TableDraggableRow>,
    )

    expect(sortableCalls).toEqual(["a", "a", "a"])
  })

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
