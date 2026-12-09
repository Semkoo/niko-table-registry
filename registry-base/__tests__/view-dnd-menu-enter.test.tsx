import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import type {
  DragCancelEvent,
  DragEndEvent,
  DragStartEvent,
} from "@dnd-kit/core"
import { DataTableViewDndMenu } from "@/components/niko-table/components/data-table-view-dnd-menu"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import type { DataTableColumnDef } from "@/components/niko-table/types"

let onDragStart: ((event: DragStartEvent) => void) | undefined
let onDragCancel: ((event: DragCancelEvent) => void) | undefined

vi.mock("@dnd-kit/core", async importOriginal => ({
  ...(await importOriginal<typeof import("@dnd-kit/core")>()),
  DndContext: (props: {
    children: React.ReactNode
    onDragStart?: (event: DragStartEvent) => void
    onDragEnd?: (event: DragEndEvent) => void
    onDragCancel?: (event: DragCancelEvent) => void
  }) => {
    onDragStart = props.onDragStart
    onDragCancel = props.onDragCancel
    return props.children
  },
}))

type Row = { id: string; name: string; city: string }

const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "name", header: "Name", meta: { label: "Name" } },
  { accessorKey: "city", header: "City", meta: { label: "City" } },
]

describe("view DnD menu Enter handling", () => {
  it("does not toggle visibility with Enter while a drag is active", async () => {
    const user = userEvent.setup()
    const onColumnVisibilityChange = vi.fn()

    await act(async () => {
      render(
        <DataTableRoot
          data={[{ id: "1", name: "Alice", city: "Oslo" }]}
          columns={columns}
          getRowId={row => row.id}
        >
          <DataTableViewDndMenu
            columnOrder={["name", "city"]}
            onColumnOrderChange={() => {}}
            onColumnVisibilityChange={onColumnVisibilityChange}
          />
        </DataTableRoot>,
      )
    })

    await user.click(screen.getByRole("combobox", { name: /toggle columns/i }))

    const searchInput = screen.getByPlaceholderText("Search columns...")
    searchInput.focus()

    await user.keyboard("{Enter}")
    expect(onColumnVisibilityChange).toHaveBeenCalledTimes(1)

    await act(async () => {
      onDragStart?.({
        active: { id: "name" },
      } as DragStartEvent)
    })

    await user.keyboard("{Enter}")
    expect(onColumnVisibilityChange).toHaveBeenCalledTimes(1)

    await act(async () => {
      onDragCancel?.({} as DragCancelEvent)
    })

    await user.keyboard("{Enter}")
    expect(onColumnVisibilityChange).toHaveBeenCalledTimes(2)

    await act(async () => {
      onDragStart?.({
        active: { id: "name" },
      } as DragStartEvent)
    })

    await user.keyboard("{Escape}")
    expect(screen.queryByPlaceholderText("Search columns...")).toBeNull()

    await user.click(screen.getByRole("combobox", { name: /toggle columns/i }))
    screen.getByPlaceholderText("Search columns...").focus()
    await user.keyboard("{Enter}")
    expect(onColumnVisibilityChange).toHaveBeenCalledTimes(3)
  })
})
