/**
 * - CSV export writes every filtered row (not the current page) and skips
 *   display columns that have no value.
 * - The pager keeps a page size the table started with (e.g. from the URL)
 *   unless `defaultPageSize` is passed.
 */
import { act, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { DataTablePagination } from "@/components/niko-table/components/data-table-pagination"
import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import {
  escapeCsvValue,
  exportTableToCSV,
} from "@/components/niko-table/filters/table-export-button"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; name: string }
const rows: Row[] = ["A", "B", "C", "D", "E"].map(name => ({ id: name, name }))
const columns: DataTableColumnDef<Row>[] = [
  { id: "select", header: "", cell: () => null },
  { accessorKey: "name", header: "Name" },
]

function ExportProbe() {
  const { table } = useDataTable<Row>()
  return <button onClick={() => exportTableToCSV(table)}>export</button>
}

function PageSizeProbe() {
  const { table } = useDataTable<Row>()
  return <output data-testid="size">{table.state.pagination.pageSize}</output>
}

afterEach(() => vi.restoreAllMocks())

describe("CSV export", () => {
  it("exports all pages and only data columns", async () => {
    let blob: Blob | undefined
    vi.spyOn(URL, "createObjectURL").mockImplementation(b => {
      blob = b as Blob
      return "blob:test"
    })
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {})

    render(
      <DataTableRoot
        data={rows}
        columns={columns}
        getRowId={r => r.id}
        config={{ enablePagination: true, initialPageSize: 2 }}
      >
        <ExportProbe />
      </DataTableRoot>,
    )
    await act(async () => screen.getByText("export").click())

    expect(await blob!.text()).toBe("name\nA\nB\nC\nD\nE")
  })

  it("quotes a lone carriage return", () => {
    expect(escapeCsvValue("a\rb")).toBe('"a\rb"')
  })
})

describe("pagination page size", () => {
  it("keeps the size the table started with when no defaultPageSize", () => {
    render(
      <DataTableRoot
        data={rows}
        columns={columns}
        getRowId={r => r.id}
        config={{ initialPageSize: 25 }}
      >
        <DataTablePagination />
        <PageSizeProbe />
      </DataTableRoot>,
    )
    expect(screen.getByTestId("size").textContent).toBe("25")
  })

  it("uses the first option when the table's size is not an option", () => {
    render(
      <DataTableRoot data={rows} columns={columns} getRowId={r => r.id}>
        <DataTablePagination pageSizeOptions={[50, 100]} />
        <PageSizeProbe />
      </DataTableRoot>,
    )
    expect(screen.getByTestId("size").textContent).toBe("50")
  })

  it("applies an explicit defaultPageSize", () => {
    render(
      <DataTableRoot data={rows} columns={columns} getRowId={r => r.id}>
        <DataTablePagination defaultPageSize={50} />
        <PageSizeProbe />
      </DataTableRoot>,
    )
    expect(screen.getByTestId("size").textContent).toBe("50")
  })
})
