import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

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
  fireEvent.keyDown(document.body, { key: "Escape" })
  await waitFor(() => {
    expect(screen.queryByText("Context action")).toBeNull()
  })
}

afterEach(() => {
  document.body.innerHTML = ""
})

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

  it("re-checks function children when outside state changes", async () => {
    function Table({ locked }: { locked: boolean }) {
      return (
        <DataTableRoot data={data} columns={columns}>
          <DataTable>
            <DataTableHeader />
            <DataTableBody>
              <DataTableRowContextMenuSlot>
                {() =>
                  locked ? null : <RowMenuItem>Context action</RowMenuItem>
                }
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
})
