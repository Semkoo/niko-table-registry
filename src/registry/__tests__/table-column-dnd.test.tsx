import { fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const sortable = vi.hoisted(() => ({
  activations: 0,
  pointerActivations: 0,
  activatorNodes: [] as Array<HTMLElement | null>,
}))

vi.mock("@dnd-kit/sortable", async importOriginal => {
  const actual = await importOriginal<typeof import("@dnd-kit/sortable")>()

  return {
    ...actual,
    useSortable: () => ({
      attributes: { role: "button", tabIndex: 0 },
      isDragging: false,
      listeners: {
        onKeyDown: (event: React.KeyboardEvent) => {
          sortable.activations += 1
          event.preventDefault()
        },
        onMouseDown: () => {
          sortable.pointerActivations += 1
        },
      },
      setActivatorNodeRef: (node: HTMLElement | null) => {
        sortable.activatorNodes.push(node)
      },
      setNodeRef: vi.fn(),
      transform: null,
    }),
  }
})

import { TableDraggableHeader } from "@/components/niko-table/filters/table-column-dnd"

describe("TableDraggableHeader", () => {
  beforeEach(() => {
    sortable.activations = 0
    sortable.pointerActivations = 0
    sortable.activatorNodes.length = 0
  })

  it("starts keyboard drag only from the header itself", () => {
    render(
      <table>
        <thead>
          <tr>
            <TableDraggableHeader
              header={
                { column: { id: "name", columns: [] }, colSpan: 1 } as never
              }
            >
              <button type="button">Sort name</button>
            </TableDraggableHeader>
          </tr>
        </thead>
      </table>,
    )

    const control = screen.getByText("Sort name").closest("button")

    expect(control).not.toBeNull()
    const header = control!.closest("th")
    expect(header).not.toBeNull()
    expect(sortable.activatorNodes).toContain(header)

    fireEvent.keyDown(control!, { key: "Enter" })
    fireEvent.keyDown(control!, { key: " " })
    expect(sortable.activations).toBe(0)

    fireEvent.keyDown(header!, { key: "Enter" })
    fireEvent.keyDown(header!, { key: " " })
    expect(sortable.activations).toBe(2)
  })

  it("keeps mouse drag activation from header children", () => {
    render(
      <table>
        <thead>
          <tr>
            <TableDraggableHeader
              header={
                { column: { id: "name", columns: [] }, colSpan: 1 } as never
              }
            >
              <button type="button">Sort name</button>
            </TableDraggableHeader>
          </tr>
        </thead>
      </table>,
    )

    const control = screen.getByText("Sort name").closest("button")
    expect(control).not.toBeNull()

    fireEvent.mouseDown(control!)
    expect(sortable.pointerActivations).toBe(1)
  })
})
