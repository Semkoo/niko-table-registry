/**
 * Column groups (`{ id, header, columns: [...] }`) and the counts the table
 * shows: issues #394 (group headers span their columns), #395 (menus and
 * feature detection see grouped columns), #408 (a nested group counts its
 * rows, not its sub-groups) and #409 (a repeated array value counts its row
 * once).
 */
import { act, cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it } from "vitest"

import { DataTableColumnHeader } from "@/components/niko-table/components/data-table-column-header"
import { DataTableColumnTitle } from "@/components/niko-table/components/data-table-column-title"
import { DataTableGroupedRows } from "@/components/niko-table/components/data-table-grouped-rows"
import { DataTableSortMenu } from "@/components/niko-table/components/data-table-sort-menu"
import { DataTableViewMenu } from "@/components/niko-table/components/data-table-view-menu"
import { DataTable } from "@/components/niko-table/core/data-table"
import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import {
  DataTableBody,
  DataTableHeader,
} from "@/components/niko-table/core/data-table-structure"
import {
  DataTableVirtualizedFlexHeader,
  DataTableVirtualizedHeader,
} from "@/components/niko-table/core/data-table-virtualized-structure"
import { buildFacetedOptions } from "@/components/niko-table/lib/build-faceted-options"
import { useGeneratedOptions } from "@/components/niko-table/hooks/use-generated-options"
import type { DataTableColumnDef, Option } from "@/components/niko-table/types"

type Person = { id: string; first: string; last: string; age: number }

const people: Person[] = [
  { id: "1", first: "Ada", last: "Lovelace", age: 36 },
  { id: "2", first: "Grace", last: "Hopper", age: 85 },
]

const groupedColumns: DataTableColumnDef<Person>[] = [
  {
    id: "name",
    header: "Name",
    columns: [
      {
        accessorKey: "first",
        meta: { label: "First" },
        header: () => (
          <DataTableColumnHeader>
            <DataTableColumnTitle title="First" />
          </DataTableColumnHeader>
        ),
      },
      { accessorKey: "last", header: "Last", meta: { label: "Last" } },
    ],
  },
  { accessorKey: "age", header: "Age", meta: { label: "Age" } },
]

afterEach(cleanup)

describe("column group headers (#394)", () => {
  it.each([
    ["DataTableHeader", DataTableHeader],
    ["DataTableVirtualizedHeader", DataTableVirtualizedHeader],
    ["DataTableVirtualizedFlexHeader", DataTableVirtualizedFlexHeader],
  ])("%s spans a group header over its columns", async (_, Header) => {
    await act(async () => {
      render(
        <DataTableRoot data={people} columns={groupedColumns}>
          <DataTable>
            <Header />
          </DataTable>
        </DataTableRoot>,
      )
    })
    const groupCell = screen.getByText("Name").closest("th")
    expect(groupCell?.colSpan).toBe(2)
  })

  it("DataTableVirtualizedFlexHeader grows a group header over its columns", async () => {
    await act(async () => {
      render(
        <DataTableRoot data={people} columns={groupedColumns}>
          <DataTable>
            <DataTableVirtualizedFlexHeader />
          </DataTable>
        </DataTableRoot>,
      )
    })
    const groupCell = screen.getByText("Name").closest("th")
    expect(groupCell?.style.flexGrow).toBe("2")
  })
})

describe("column groups in menus and detection (#395)", () => {
  it("the View menu lists the columns inside a group", async () => {
    const user = userEvent.setup()
    await act(async () => {
      render(
        <DataTableRoot data={people} columns={groupedColumns}>
          <DataTableViewMenu />
        </DataTableRoot>,
      )
    })
    await user.click(screen.getByRole("combobox", { name: /toggle columns/i }))
    const labels = Array.from(
      document.querySelectorAll('[data-slot="command-item"]'),
    ).map(item => item.textContent?.trim())
    expect(labels).toEqual(["First", "Last", "Age"])
  })

  it("the Sort menu offers the columns inside a group", async () => {
    const user = userEvent.setup()
    await act(async () => {
      render(
        <DataTableRoot
          data={people}
          columns={groupedColumns}
          config={{ enableSorting: true }}
        >
          <DataTableSortMenu />
        </DataTableRoot>,
      )
    })
    await user.click(screen.getByRole("button", { name: /sort/i }))
    await user.click(await screen.findByRole("button", { name: /add sort/i }))
    expect(document.querySelector('[id$="-sort-first"]')).not.toBeNull()
  })

  it("a sortable header inside a group turns sorting on", async () => {
    let canSort: boolean | undefined
    function Probe() {
      const { table } = useDataTable<Person>()
      canSort = table.getColumn("first")?.getCanSort()
      return null
    }
    await act(async () => {
      render(
        <DataTableRoot data={people} columns={groupedColumns}>
          <Probe />
        </DataTableRoot>,
      )
    })
    expect(canSort).toBe(true)
  })
})

describe("nested group row count (#408)", () => {
  type Staff = { id: string; dept: string; team: string }
  const staff: Staff[] = [
    { id: "1", dept: "Eng", team: "Web" },
    { id: "2", dept: "Eng", team: "Web" },
    { id: "3", dept: "Eng", team: "Web" },
    { id: "4", dept: "Eng", team: "Data" },
    { id: "5", dept: "Eng", team: "Data" },
  ]
  const staffColumns: DataTableColumnDef<Staff>[] = [
    { accessorKey: "dept", header: "Dept" },
    { accessorKey: "team", header: "Team" },
  ]

  it("counts the rows a group holds, not its sub-groups", async () => {
    await act(async () => {
      render(
        <DataTableRoot
          data={staff}
          columns={staffColumns}
          initialState={{ grouping: ["dept", "team"], expanded: true }}
        >
          <DataTable>
            <DataTableHeader />
            <DataTableBody>
              <DataTableGroupedRows />
            </DataTableBody>
          </DataTable>
        </DataTableRoot>,
      )
    })
    const engRow = Array.from(
      document.querySelectorAll('tr[data-row-type="grouped"]'),
    ).find(row => row.textContent?.includes("Eng"))
    expect(engRow?.textContent).toContain("5 rows")
  })
})

describe("faceted counts with repeated array values (#409)", () => {
  type Post = { id: string; tags: string[] }
  const posts: Post[] = [
    { id: "1", tags: ["x", "x"] },
    { id: "2", tags: ["y"] },
  ]

  it("counts a row once per value", async () => {
    let toolbar: Option[] = []
    let generated: Option[] = []
    function Probe() {
      const { table } = useDataTable<Post>()
      generated = useGeneratedOptions(table).tags ?? []
      toolbar = buildFacetedOptions(
        table,
        table.getCoreRowModel().rows,
        "tags",
        [],
        undefined,
        {
          limitToFilteredRows: false,
          dynamicCounts: false,
          showCounts: true,
          autoOptionsFormat: false,
        },
      )
      return null
    }
    await act(async () => {
      render(
        <DataTableRoot
          data={posts}
          columns={[
            {
              accessorKey: "tags",
              header: "Tags",
              meta: { variant: "multiSelect" },
            },
          ]}
        >
          <Probe />
        </DataTableRoot>,
      )
    })
    for (const options of [toolbar, generated]) {
      expect(options.find(o => o.value === "x")?.count).toBe(1)
      expect(options.find(o => o.value === "y")?.count).toBe(1)
    }
  })
})
