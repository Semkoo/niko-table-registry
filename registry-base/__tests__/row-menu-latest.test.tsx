import * as React from "react"
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import {
  DataTableBody,
  DataTableHeader,
} from "@/components/niko-table/core/data-table-structure"
import { RowMenuItem } from "@/components/niko-table/components/data-table-row-menu"
import { DataTableRowContextMenuSlot } from "@/components/niko-table/components/data-table-row-context-menu-slot"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; name: string }

const data: Row[] = [{ id: "1", name: "Ada" }]
const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "name", header: "Name" },
]

function getDataRow() {
  const row = screen.getByText("Ada").closest("tr")
  expect(row).not.toBeNull()
  return row as HTMLTableRowElement
}

async function openContextMenu(row: HTMLElement) {
  fireEvent.contextMenu(row)
}

async function closeContextMenu() {
  // React Aria listens on the focused menu, the others on the document.
  fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" })
  await waitFor(() => {
    expect(screen.queryByText("Context action")).toBeNull()
  })
}

afterEach(cleanup)

describe("DataTableRowContextMenuSlot", () => {
  it("re-checks enabledFor when outside state changes", async () => {
    function Table({ locked }: { locked: boolean }) {
      return (
        <DataTableRoot data={data} columns={columns}>
          <DataTable>
            <DataTableHeader />
            <DataTableBody>
              <DataTableRowContextMenuSlot enabledFor={() => !locked}>
                <RowMenuItem>Context action</RowMenuItem>
              </DataTableRowContextMenuSlot>
            </DataTableBody>
          </DataTable>
        </DataTableRoot>
      )
    }

    const { rerender } = render(<Table locked />)

    await act(async () => {
      await openContextMenu(getDataRow())
    })
    expect(screen.queryByText("Context action")).toBeNull()

    rerender(<Table locked={false} />)

    await act(async () => {
      await openContextMenu(getDataRow())
    })
    expect(await screen.findByText("Context action")).not.toBeNull()

    await closeContextMenu()

    rerender(<Table locked />)

    await act(async () => {
      await openContextMenu(getDataRow())
    })
    expect(screen.queryByText("Context action")).toBeNull()
  })

  it("re-checks its children when outside state changes", async () => {
    function Table({ locked }: { locked: boolean }) {
      return (
        <DataTableRoot data={data} columns={columns}>
          <DataTable>
            <DataTableHeader />
            <DataTableBody>
              <DataTableRowContextMenuSlot>
                {locked ? null : <RowMenuItem>Context action</RowMenuItem>}
              </DataTableRowContextMenuSlot>
            </DataTableBody>
          </DataTable>
        </DataTableRoot>
      )
    }

    const { rerender } = render(<Table locked />)

    await act(async () => {
      await openContextMenu(getDataRow())
    })
    expect(screen.queryByText("Context action")).toBeNull()

    rerender(<Table locked={false} />)

    await act(async () => {
      await openContextMenu(getDataRow())
    })
    expect(await screen.findByText("Context action")).not.toBeNull()

    await closeContextMenu()

    rerender(<Table locked />)

    await act(async () => {
      await openContextMenu(getDataRow())
    })
    expect(screen.queryByText("Context action")).toBeNull()
  })

  it("updates a menu that is already open, without re-rendering the rows", async () => {
    const onCell = vi.fn()
    const spyColumns: DataTableColumnDef<Row>[] = [
      {
        accessorKey: "name",
        header: "Name",
        cell: ({ row }) => {
          onCell()
          return row.original.name
        },
      },
    ]
    let setLabel: (label: string) => void = () => {}
    // The state sits next to the body, so only the body re-renders.
    function Body() {
      const [label, set] = React.useState("First action")
      setLabel = set
      return (
        <DataTableBody>
          <DataTableRowContextMenuSlot>
            <RowMenuItem>{label}</RowMenuItem>
          </DataTableRowContextMenuSlot>
        </DataTableBody>
      )
    }
    render(
      <DataTableRoot data={data} columns={spyColumns}>
        <DataTable>
          <DataTableHeader />
          <Body />
        </DataTable>
      </DataTableRoot>,
    )
    await act(async () => {
      await openContextMenu(getDataRow())
    })
    expect(await screen.findByText("First action")).not.toBeNull()

    onCell.mockClear()
    await act(async () => setLabel("Second action"))

    expect(await screen.findByText("Second action")).not.toBeNull()
    expect(screen.queryByText("First action")).toBeNull()
    expect(onCell).not.toHaveBeenCalled()
  })
})
