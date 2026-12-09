/**
 * Column drag-and-drop must move the dragged column even when `columnOrder`
 * lists only some columns (or none: TanStack's default is `[]`). The table
 * shows the unlisted columns after the listed ones, so the drop works on that
 * full order (#379).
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

function renderWithOrder(columnOrder: string[]) {
  const onColumnOrderChange = vi.fn()
  render(
    <DataTableRoot data={[]} columns={columns} state={{ columnOrder }}>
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
})
