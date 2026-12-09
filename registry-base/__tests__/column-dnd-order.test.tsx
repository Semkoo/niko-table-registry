/**
 * Column drag-and-drop must move the dragged column even when `columnOrder`
 * lists only some columns (or none: TanStack's default is `[]`). The table
 * shows the unlisted columns after the listed ones, so the drop works on that
 * full order (#379). A pinned column is drawn at its edge, so the sortable
 * list follows that on-screen order too; otherwise a drag of another column
 * shifts the pinned one out of place.
 */
import { render } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import type { DragEndEvent } from "@dnd-kit/core"
import { DataTableColumnDndProvider } from "@/components/niko-table/components/data-table-column-dnd"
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

// Capture the order the sortable list is given.
let sortableItems: string[] = []
vi.mock("@dnd-kit/sortable", async importOriginal => ({
  ...(await importOriginal<typeof import("@dnd-kit/sortable")>()),
  SortableContext: (props: { items: string[]; children: React.ReactNode }) => {
    sortableItems = props.items
    return props.children
  },
}))

type Row = { a: string; b: string; c: string; d: string }

const columns: DataTableColumnDef<Row>[] = ["a", "b", "c", "d"].map(id => ({
  id,
  accessorKey: id as keyof Row,
  header: id,
}))

const drag = (activeId: string, overId: string) =>
  onDragEnd!({
    active: { id: activeId },
    over: { id: overId },
  } as unknown as DragEndEvent)

function renderWithOrder(
  columnOrder: string[],
  columnPinning = { start: [] as string[], end: [] as string[] },
) {
  const onColumnOrderChange = vi.fn()
  render(
    <DataTableRoot
      data={[]}
      columns={columns}
      state={{ columnOrder, columnPinning }}
    >
      <DataTableColumnDndProvider
        columnOrder={columnOrder}
        onColumnOrderChange={onColumnOrderChange}
      >
        {null}
      </DataTableColumnDndProvider>
    </DataTableRoot>,
  )
  return onColumnOrderChange
}

describe("column DnD order", () => {
  it("moves a column that is missing from a partial columnOrder", () => {
    const onChange = renderWithOrder(["a", "b", "c"])
    drag("d", "a")
    expect(onChange).toHaveBeenCalledWith(["d", "a", "b", "c"])
  })

  it("moves a column when columnOrder is empty", () => {
    const onChange = renderWithOrder([])
    drag("b", "a")
    expect(onChange).toHaveBeenCalledWith(["b", "a", "c", "d"])
  })

  it("ignores a drop on an id that is not a column", () => {
    const onChange = renderWithOrder(["a", "b", "c", "d"])
    drag("a", "not-a-column")
    expect(onChange).not.toHaveBeenCalled()
  })

  it("lists pinned columns at their edges, as drawn", () => {
    const onChange = renderWithOrder(["a", "b", "c", "d"], {
      start: ["c"],
      end: ["a"],
    })
    expect(sortableItems).toEqual(["c", "b", "d", "a"])
    // The drop works on that on-screen order: D onto B.
    drag("d", "b")
    expect(onChange).toHaveBeenCalledWith(["c", "d", "b", "a"])
  })

  it("keeps a pinned column inside its pin segment", () => {
    const onChange = renderWithOrder(["a", "b", "c", "d"], {
      start: ["a"],
      end: ["d"],
    })
    drag("a", "c")
    drag("d", "b")
    drag("b", "a")
    expect(onChange).not.toHaveBeenCalled()
    drag("c", "b")
    expect(onChange).toHaveBeenCalledWith(["a", "c", "b", "d"])
  })
})
