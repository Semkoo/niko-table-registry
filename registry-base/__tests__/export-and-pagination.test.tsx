/**
 * - CSV export writes every filtered row (not the current page) and skips
 *   display columns that have no value.
 * - It writes the visible columns in the order on screen (#390), every leaf
 *   row whatever is expanded, in sort order, selected or not (#391), and an
 *   invalid date as an empty cell (#392).
 * - The pager keeps a page size the table started with (e.g. from the URL)
 *   unless `defaultPageSize` is passed.
 */
import { act, render, screen, waitFor } from "@testing-library/react"
import {
  functionalUpdate,
  type PaginationState,
  type Updater,
} from "@tanstack/react-table"
import * as React from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { DataTablePagination } from "@/components/niko-table/components/data-table-pagination"
import { DataTableGroupedRows } from "@/components/niko-table/components/data-table-grouped-rows"
import { DataTable } from "@/components/niko-table/core/data-table"
import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTableBody } from "@/components/niko-table/core/data-table-structure"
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

function ExportProbe({ onlySelected = false }: { onlySelected?: boolean }) {
  const { table } = useDataTable<Row>()
  return (
    <button onClick={() => exportTableToCSV(table, { onlySelected })}>
      export
    </button>
  )
}

/** Click the probe's button and return the CSV it would download. */
async function exportedCsv() {
  let blob: Blob | undefined
  vi.spyOn(URL, "createObjectURL").mockImplementation(b => {
    blob = b as Blob
    return "blob:test"
  })
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {})
  await act(async () => screen.getByText("export").click())
  // `text()` drops the byte order mark, so check it on the bytes.
  const bytes = new Uint8Array(await blob!.arrayBuffer())
  expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
  return blob!.text()
}

type Staff = { id: string; dept: string; name: string; secret: string }
const staff: Staff[] = [
  { id: "1", dept: "Eng", name: "C", secret: "x" },
  { id: "2", dept: "Ops", name: "A", secret: "y" },
  { id: "3", dept: "Eng", name: "B", secret: "z" },
]
const staffColumns: DataTableColumnDef<Staff>[] = [
  { accessorKey: "dept", header: "Dept" },
  { accessorKey: "name", header: "Name" },
  { accessorKey: "secret", header: "Secret" },
]

type TreeNode = { id: string; name: string; children?: TreeNode[] }
const tree: TreeNode[] = [
  { id: "p", name: "Parent", children: [{ id: "c", name: "Child" }] },
]
const treeColumns: DataTableColumnDef<TreeNode>[] = [
  { accessorKey: "name", header: "Name" },
]

function PageSizeProbe() {
  const { table } = useDataTable<Row>()
  return <output data-testid="size">{table.state.pagination.pageSize}</output>
}

function PageIndexProbe() {
  const { table } = useDataTable<Row>()
  return (
    <>
      <button onClick={() => table.setPageIndex(2)}>go to page 3</button>
      <output data-testid="page-index">
        {table.state.pagination.pageIndex}
      </output>
    </>
  )
}

function ControlledLoadingPaginationTable() {
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 2,
    pageSize: 10,
  })

  const handlePaginationChange = (updater: Updater<PaginationState>) => {
    setPagination(previous => functionalUpdate(updater, previous))
  }

  return (
    <DataTableRoot
      data={[]}
      columns={columns}
      state={{ pagination }}
      onPaginationChange={handlePaginationChange}
      isLoading
      config={{ enablePagination: true }}
    >
      <DataTablePagination />
      <PageIndexProbe />
    </DataTableRoot>
  )
}

function ControlledLateDataPaginationTable({ data }: { data: Row[] }) {
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 4,
    pageSize: 10,
  })

  const handlePaginationChange = (updater: Updater<PaginationState>) => {
    setPagination(previous => functionalUpdate(updater, previous))
  }

  return (
    <DataTableRoot
      data={data}
      columns={columns}
      state={{ pagination }}
      onPaginationChange={handlePaginationChange}
      config={{ enablePagination: true }}
    >
      <DataTablePagination />
      <PageIndexProbe />
    </DataTableRoot>
  )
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

  it("exports the visible columns in the order on screen", async () => {
    render(
      <DataTableRoot
        data={staff}
        columns={staffColumns}
        getRowId={r => r.id}
        initialState={{
          columnVisibility: { secret: false },
          columnOrder: ["name", "dept", "secret"],
          columnPinning: { start: [], end: ["name"] },
        }}
      >
        <ExportProbe />
      </DataTableRoot>,
    )
    expect(await exportedCsv()).toBe("dept,name\nEng,C\nOps,A\nEng,B")
  })

  it("exports the rows of collapsed groups, not the group rows", async () => {
    render(
      <DataTableRoot
        data={staff}
        columns={staffColumns}
        getRowId={r => r.id}
        initialState={{
          grouping: ["dept"],
          sorting: [{ id: "name", desc: false }],
        }}
        config={{ enableSorting: true }}
      >
        <DataTable>
          <DataTableBody>
            <DataTableGroupedRows />
          </DataTableBody>
        </DataTable>
        <ExportProbe />
      </DataTableRoot>,
    )
    expect(await exportedCsv()).toBe(
      "dept,name,secret\nEng,B,z\nEng,C,x\nOps,A,y",
    )
  })

  it('keeps the group column that groupedColumnMode "remove" hides', async () => {
    render(
      <DataTableRoot
        data={staff}
        columns={staffColumns}
        getRowId={r => r.id}
        config={{ groupedColumnMode: "remove" }}
        initialState={{ grouping: ["dept"] }}
      >
        <DataTable>
          <DataTableBody>
            <DataTableGroupedRows />
          </DataTableBody>
        </DataTable>
        <ExportProbe />
      </DataTableRoot>,
    )
    expect(await exportedCsv()).toBe(
      "dept,name,secret\nEng,C,x\nEng,B,z\nOps,A,y",
    )
  })

  it('leaves out a grouped column the user hid, even with "remove"', async () => {
    render(
      <DataTableRoot
        data={staff}
        columns={staffColumns}
        getRowId={r => r.id}
        config={{ groupedColumnMode: "remove" }}
        initialState={{ grouping: ["dept"], columnVisibility: { dept: false } }}
      >
        <DataTable>
          <DataTableBody>
            <DataTableGroupedRows />
          </DataTableBody>
        </DataTable>
        <ExportProbe />
      </DataTableRoot>,
    )
    expect(await exportedCsv()).toBe("name,secret\nC,x\nB,z\nA,y")
  })

  it("exports the children of collapsed tree rows", async () => {
    render(
      <DataTableRoot
        data={tree}
        columns={treeColumns}
        getRowId={r => r.id}
        getSubRows={r => r.children}
      >
        <ExportProbe />
      </DataTableRoot>,
    )
    expect(await exportedCsv()).toBe("name\nParent\nChild")
  })

  it("exports the selected rows in sort order", async () => {
    render(
      <DataTableRoot
        data={staff}
        columns={staffColumns}
        getRowId={r => r.id}
        initialState={{
          sorting: [{ id: "name", desc: false }],
          rowSelection: { "1": true, "2": true, "3": true },
        }}
        config={{ enableSorting: true }}
      >
        <ExportProbe onlySelected />
      </DataTableRoot>,
    )
    expect(await exportedCsv()).toBe(
      "dept,name,secret\nOps,A,y\nEng,B,z\nEng,C,x",
    )
  })

  it("exports a selected child whose parent is not selected", async () => {
    render(
      <DataTableRoot
        data={tree}
        columns={treeColumns}
        getRowId={r => r.id}
        getSubRows={r => r.children}
        initialState={{ rowSelection: { c: true } }}
      >
        <ExportProbe onlySelected />
      </DataTableRoot>,
    )
    expect(await exportedCsv()).toBe("name\nChild")
  })

  it("writes an invalid date as an empty cell", () => {
    expect(escapeCsvValue(new Date("nope"))).toBe("")
  })

  it("quotes a lone carriage return", () => {
    expect(escapeCsvValue("a\rb")).toBe('"a\rb"')
  })
})

describe("pagination page clamping", () => {
  it("moves back to the last page when the row count shrinks", async () => {
    const manyRows = Array.from({ length: 25 }, (_, index) => ({
      id: String(index),
      name: `Row ${index + 1}`,
    }))
    const { rerender } = render(
      <DataTableRoot
        data={manyRows}
        columns={columns}
        getRowId={row => row.id}
        config={{ initialPageSize: 10 }}
      >
        <DataTablePagination />
        <PageIndexProbe />
      </DataTableRoot>,
    )

    await act(async () => screen.getByText("go to page 3").click())
    expect(screen.getByTestId("page-index").textContent).toBe("2")

    rerender(
      <DataTableRoot
        data={manyRows.slice(0, 6)}
        columns={columns}
        getRowId={row => row.id}
        config={{ initialPageSize: 10 }}
      >
        <DataTablePagination />
        <PageIndexProbe />
      </DataTableRoot>,
    )

    await waitFor(() => {
      expect(screen.getByTestId("page-index").textContent).toBe("0")
      expect(screen.getByText("1-6 of 6 items")).toBeTruthy()
    })
  })

  it("keeps a controlled URL page while loading empty data", async () => {
    render(<ControlledLoadingPaginationTable />)

    await waitFor(() => {
      expect(screen.getByTestId("page-index").textContent).toBe("2")
    })
  })

  it("keeps a controlled URL page while data arrives late without loading", async () => {
    const lateRows = Array.from({ length: 100 }, (_, index) => ({
      id: String(index),
      name: `Row ${index + 1}`,
    }))
    const { rerender } = render(<ControlledLateDataPaginationTable data={[]} />)

    await waitFor(() => {
      expect(screen.getByTestId("page-index").textContent).toBe("4")
    })

    rerender(<ControlledLateDataPaginationTable data={lateRows} />)

    await waitFor(() => {
      expect(screen.getByTestId("page-index").textContent).toBe("4")
    })
  })

  it("moves back when a larger page size comes from outside (e.g. the URL)", async () => {
    const manyRows = Array.from({ length: 100 }, (_, index) => ({
      id: String(index),
      name: `Row ${index + 1}`,
    }))
    function ExternalPageSizeTable() {
      const [pagination, setPagination] = React.useState<PaginationState>({
        pageIndex: 4,
        pageSize: 10,
      })
      return (
        <DataTableRoot
          data={manyRows}
          columns={columns}
          state={{ pagination }}
          onPaginationChange={updater =>
            setPagination(previous => functionalUpdate(updater, previous))
          }
          config={{ enablePagination: true }}
        >
          <button
            onClick={() =>
              setPagination(previous => ({ ...previous, pageSize: 50 }))
            }
          >
            size 50
          </button>
          <DataTablePagination />
          <PageIndexProbe />
        </DataTableRoot>
      )
    }
    render(<ExternalPageSizeTable />)
    expect(screen.getByTestId("page-index").textContent).toBe("4")

    await act(async () => screen.getByText("size 50").click())

    await waitFor(() => {
      expect(screen.getByTestId("page-index").textContent).toBe("1")
    })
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
