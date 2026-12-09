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

import { DataTableColumnDndProvider } from "@/components/niko-table/components/data-table-column-dnd"
import { DataTableDndHeader } from "@/components/niko-table/core/data-table-column-dnd-structure"
import { DataTableVirtualizedDndHeader } from "@/components/niko-table/core/data-table-virtualized-column-dnd-structure"
import { DataTableColumnResize } from "@/components/niko-table/components/data-table-column-resize"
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
  DataTableVirtualizedBody,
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
    expect(groupCell?.style.flexBasis).toBe("0px")
  })
})

describe("sized column groups (#394)", () => {
  type Row = {
    id: string
    first: string
    last: string
    age: number
    city: string
  }
  const rows: Row[] = [
    { id: "1", first: "Ada", last: "Lovelace", age: 36, city: "London" },
  ]
  const sized: DataTableColumnDef<Row>[] = [
    {
      id: "name",
      header: "Name",
      columns: [
        { accessorKey: "first", header: "First", size: 300 },
        { accessorKey: "last", header: "Last", size: 100 },
      ],
    },
    { accessorKey: "age", header: "Age", size: 80 },
    {
      id: "where",
      header: "Where",
      columns: [{ accessorKey: "city", header: "City", size: 120 }],
    },
  ]
  const colWidths = () =>
    Array.from(document.querySelectorAll("colgroup > col")).map(
      col => (col as HTMLElement).style.width,
    )

  it.each([
    ["DataTableHeader", DataTableHeader],
    ["DataTableVirtualizedHeader", DataTableVirtualizedHeader],
  ])(
    "%s sizes columns from the leaf row, not the group row",
    async (_, Header) => {
      await act(async () => {
        render(
          <DataTableRoot
            data={rows}
            columns={sized}
            state={{ columnSizing: { last: 400 } }}
          >
            <DataTableColumnResize />
            <DataTable>
              <Header />
            </DataTable>
          </DataTableRoot>,
        )
      })
      // First is the flex-fill column: no width, it takes the leftover.
      expect(colWidths()).toEqual(["", "400px", "80px", "120px"])
      expect(screen.getByText("Name").closest("th")?.style.width).toBe("")
    },
  )

  it("an ungrouped table renders no colgroup", async () => {
    await act(async () => {
      render(
        <DataTableRoot data={people} columns={[{ accessorKey: "age" }]}>
          <DataTable>
            <DataTableHeader />
          </DataTable>
        </DataTableRoot>,
      )
    })
    expect(document.querySelector("colgroup")).toBeNull()
  })

  it("the virtualized width lock writes leaf widths to the columns", async () => {
    await act(async () => {
      render(
        <DataTableRoot data={rows} columns={sized}>
          <DataTable height={400}>
            <DataTableVirtualizedHeader />
            <DataTableVirtualizedBody estimateSize={40} />
          </DataTable>
        </DataTableRoot>,
      )
    })
    // jsdom measures 0px, so each column locks at its `size`.
    expect(colWidths()).toEqual(["300px", "100px", "80px", "120px"])
  })

  it("the flex header sizes a group from its sized leaves", async () => {
    await act(async () => {
      render(
        <DataTableRoot data={rows} columns={sized}>
          <DataTable>
            <DataTableVirtualizedFlexHeader />
          </DataTable>
        </DataTableRoot>,
      )
    })
    const name = screen.getByText("Name").closest("th")
    expect([name?.style.flexGrow, name?.style.flexBasis]).toEqual([
      "0",
      "400px",
    ])
    const where = screen.getByText("Where").closest("th")
    expect(where?.style.flexBasis).toBe("120px")
  })

  it("grouped columns get the auto filter function for their variant", async () => {
    type Event = { id: string; title: string; date: Date; price: number }
    const events: Event[] = [
      { id: "1", title: "A", date: new Date(2026, 0, 15), price: 10 },
      { id: "2", title: "B", date: new Date(2026, 2, 15), price: 50 },
    ]
    let filterFns: unknown[] = []
    let matched = -1
    function Probe() {
      const { table } = useDataTable<Event>()
      filterFns = ["date", "price"].map(
        id => table.getColumn(id)?.columnDef.filterFn,
      )
      matched = table.getFilteredRowModel().rows.length
      return null
    }
    await act(async () => {
      render(
        <DataTableRoot
          data={events}
          columns={[
            { accessorKey: "title" },
            {
              id: "details",
              header: "Details",
              columns: [
                { accessorKey: "date", meta: { variant: "dateRange" } },
                { accessorKey: "price", meta: { variant: "range" } },
              ],
            },
          ]}
          config={{ enableFilters: true }}
          state={{
            columnFilters: [
              {
                id: "date",
                value: [
                  new Date(2026, 0, 1).getTime(),
                  new Date(2026, 0, 31).getTime(),
                ],
              },
            ],
          }}
        >
          <Probe />
        </DataTableRoot>,
      )
    })
    expect(filterFns).toEqual(["dateRange", "numberRange"])
    expect(matched).toBe(1)
  })

  it("a column with an empty `columns` list is a leaf for auto filter functions", async () => {
    let filterFn: unknown
    function Probe() {
      const { table } = useDataTable<{ price: number }>()
      filterFn = table.getColumn("price")?.columnDef.filterFn
      return null
    }
    await act(async () => {
      render(
        <DataTableRoot
          data={[{ price: 1 }]}
          columns={[
            { accessorKey: "price", columns: [], meta: { variant: "range" } },
          ]}
        >
          <Probe />
        </DataTableRoot>,
      )
    })
    expect(filterFn).toBe("numberRange")
  })
})

describe("group headers over pinned and placeholder cells (#394)", () => {
  type Row = {
    id: string
    first: string
    last: string
    amount: number
    notes: string
  }
  const rows: Row[] = [
    { id: "1", first: "Ada", last: "Lovelace", amount: 1, notes: "n" },
  ]
  const pinnedColumns: DataTableColumnDef<Row>[] = [
    { accessorKey: "id", header: "Id" },
    {
      id: "name",
      header: "Name",
      columns: [
        { accessorKey: "first", header: "First", size: 120 },
        { accessorKey: "last", header: "Last", size: 120 },
      ],
    },
    {
      id: "money",
      header: "Money",
      columns: [
        { accessorKey: "amount", header: "Amount", size: 100 },
        { accessorKey: "notes", header: "Notes" },
      ],
    },
  ]

  it.each([
    ["DataTableHeader", DataTableHeader],
    ["DataTableVirtualizedHeader", DataTableVirtualizedHeader],
    ["DataTableVirtualizedFlexHeader", DataTableVirtualizedFlexHeader],
  ])(
    "%s does not stick a group header for its pinned leaf",
    async (_, Header) => {
      await act(async () => {
        render(
          <DataTableRoot
            data={rows}
            columns={pinnedColumns}
            initialState={{
              columnPinning: { start: ["first"], end: ["amount"] },
            }}
          >
            <DataTable>
              <Header />
            </DataTable>
          </DataTableRoot>,
        )
      })
      for (const label of ["Name", "Money"]) {
        for (const el of screen.getAllByText(label)) {
          expect(el.closest("th")?.style.position).toBe("")
        }
      }
      // The leaves themselves still stick.
      expect(screen.getByText("First").closest("th")?.style.position).toBe(
        "sticky",
      )
    },
  )

  it.each([
    ["DataTableHeader", DataTableHeader],
    ["DataTableVirtualizedHeader", DataTableVirtualizedHeader],
    ["DataTableVirtualizedFlexHeader", DataTableVirtualizedFlexHeader],
  ])("%s puts no resize handle on placeholder cells", async (_, Header) => {
    await act(async () => {
      render(
        <DataTableRoot data={rows} columns={pinnedColumns}>
          <DataTableColumnResize />
          <DataTable>
            <Header />
          </DataTable>
        </DataTableRoot>,
      )
    })
    const placeholders = Array.from(
      document.querySelectorAll("thead tr:first-child th"),
    ).filter(th => !th.textContent?.trim())
    expect(placeholders.length).toBeGreaterThan(0)
    for (const th of placeholders) {
      expect(th.querySelector('[role="separator"]')).toBeNull()
    }
  })

  it.each([
    ["DataTableDndHeader", DataTableDndHeader],
    ["DataTableVirtualizedDndHeader", DataTableVirtualizedDndHeader],
  ])(
    "%s does not stick a group header or put a handle on a placeholder",
    async (_, Header) => {
      const order = ["id", "first", "last", "amount", "notes"]
      await act(async () => {
        render(
          <DataTableRoot
            data={rows}
            columns={pinnedColumns}
            state={{ columnOrder: order }}
            initialState={{
              columnPinning: { start: ["first"], end: ["amount"] },
            }}
          >
            <DataTableColumnResize />
            <DataTableColumnDndProvider
              columnOrder={order}
              onColumnOrderChange={() => {}}
            >
              <DataTable>
                <Header />
              </DataTable>
            </DataTableColumnDndProvider>
          </DataTableRoot>,
        )
      })
      for (const label of ["Name", "Money"]) {
        for (const el of screen.getAllByText(label)) {
          expect(el.closest("th")?.style.position).not.toBe("sticky")
        }
      }
      expect(screen.getByText("First").closest("th")?.style.position).toBe(
        "sticky",
      )
      const placeholders = Array.from(
        document.querySelectorAll("thead tr:first-child th"),
      ).filter(th => !th.textContent?.trim())
      expect(placeholders.length).toBeGreaterThan(0)
      for (const th of placeholders) {
        expect(th.querySelector('[role="separator"]')).toBeNull()
      }
    },
  )

  it("an ungrouped header has no colSpan attribute", async () => {
    await act(async () => {
      render(
        <DataTableRoot data={people} columns={[{ accessorKey: "age" }]}>
          <DataTable>
            <DataTableHeader />
          </DataTable>
        </DataTableRoot>,
      )
    })
    expect(document.querySelector("th")?.hasAttribute("colspan")).toBe(false)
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
