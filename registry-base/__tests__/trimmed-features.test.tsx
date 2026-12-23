/**
 * `lib/data-table-features.ts` tells users to drop the groups their tables
 * never use. TanStack then removes those methods and state slices, so every
 * shared piece (headers, bodies, cells, provider) must work without them.
 * The React Aria and UI SDK projects run this file too, on their own tree.
 */
import * as React from "react"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { tableFeatures, useTable } from "@tanstack/react-table"
import { afterEach, describe, expect, it, vi } from "vitest"

import { DataTableClearFilter } from "@/components/niko-table/components/data-table-clear-filter"
import { DataTableColumnActions } from "@/components/niko-table/components/data-table-column-actions"
import { DataTableColumnDndProvider } from "@/components/niko-table/components/data-table-column-dnd"
import { DataTableColumnHeader } from "@/components/niko-table/components/data-table-column-header"
import { DataTableColumnResize } from "@/components/niko-table/components/data-table-column-resize"
import { DataTableColumnTitle } from "@/components/niko-table/components/data-table-column-title"
import { DataTableExportButton } from "@/components/niko-table/components/data-table-export-button"
import { DataTableRowDndProvider } from "@/components/niko-table/components/data-table-row-dnd"
import { DataTableViewMenu } from "@/components/niko-table/components/data-table-view-menu"
import { DataTable } from "@/components/niko-table/core/data-table"
import {
  DataTableDndColumnBody,
  DataTableDndHeader,
} from "@/components/niko-table/core/data-table-column-dnd-structure"
import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTableDndBody } from "@/components/niko-table/core/data-table-row-dnd-structure"
import {
  DataTableBody,
  DataTableEmptyBody,
  DataTableHeader,
} from "@/components/niko-table/core/data-table-structure"
import {
  DataTableVirtualizedDndColumnBody,
  DataTableVirtualizedDndHeader,
} from "@/components/niko-table/core/data-table-virtualized-column-dnd-structure"
import { DataTableVirtualizedDndBody } from "@/components/niko-table/core/data-table-virtualized-row-dnd-structure"
import {
  DataTableVirtualizedBody,
  DataTableVirtualizedEmptyBody,
  DataTableVirtualizedHeader,
} from "@/components/niko-table/core/data-table-virtualized-structure"
import {
  TableColumnSortMenu,
  TableColumnSortOptions,
} from "@/components/niko-table/filters/table-column-sort"
import * as registered from "@/components/niko-table/lib/data-table-features"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Groups = Record<string, object>
const current = vi.hoisted(() => ({ features: undefined as unknown }))

vi.mock(
  "@/components/niko-table/lib/data-table-features",
  async importOriginal => {
    const original = await importOriginal<typeof registered>()
    return {
      ...original,
      get features() {
        return current.features ?? original.features
      },
    }
  },
)

const {
  coreFeatures,
  filteringFeatures,
  sortingFeatures,
  expandingFeatures,
  groupingFeatures,
  paginationFeatures,
  selectionFeatures,
} = registered

const ALL: Groups = {
  filteringFeatures,
  sortingFeatures,
  groupingFeatures,
  paginationFeatures,
  selectionFeatures,
}
const without = (name: string): Groups =>
  Object.fromEntries(Object.entries(ALL).filter(([key]) => key !== name))

const SETS: Record<string, Groups> = {
  "every group": ALL,
  "no filtering": without("filteringFeatures"),
  "no sorting": without("sortingFeatures"),
  "no grouping": { ...without("groupingFeatures"), expandingFeatures },
  "no grouping or expanding": without("groupingFeatures"),
  "no pagination": without("paginationFeatures"),
  "no selection": without("selectionFeatures"),
  "sorting only": { sortingFeatures },
  "core only": {},
}

function register(groups: Groups) {
  current.features = tableFeatures(
    Object.assign({}, coreFeatures, ...Object.values(groups)),
  )
}

type Row = { id: string; name: string }
type Table = ReturnType<typeof useDataTable<Row>>["table"]
const data: Row[] = [
  { id: "1", name: "Ada" },
  { id: "2", name: "Bob" },
]
const columns: DataTableColumnDef<Row>[] = [
  {
    accessorKey: "name",
    header: () => (
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnActions>
          <span>Items</span>
        </DataTableColumnActions>
      </DataTableColumnHeader>
    ),
    meta: { label: "Name", expandedContent: row => <p>About {row.name}</p> },
  },
]
const columnOrder = ["name"]
const noop = () => {}

const PAIRS = {
  regular: [DataTableHeader, DataTableBody],
  virtualized: [DataTableVirtualizedHeader, DataTableVirtualizedBody],
  "row drag": [DataTableHeader, DataTableDndBody],
  "column drag": [DataTableDndHeader, DataTableDndColumnBody],
  "virtualized row drag": [
    DataTableVirtualizedHeader,
    DataTableVirtualizedDndBody,
  ],
  "virtualized column drag": [
    DataTableVirtualizedDndHeader,
    DataTableVirtualizedDndColumnBody,
  ],
} as unknown as Record<
  string,
  [
    React.ComponentType,
    React.ComponentType<{
      children?: React.ReactNode
      onRowClick?: (row: Row) => void
    }>,
  ]
>

afterEach(() => {
  cleanup()
  current.features = undefined
})

describe.each(Object.entries(SETS))("with %s registered", (_set, groups) => {
  it.each(Object.entries(PAIRS))(
    "renders a %s table",
    (_name, [Header, Body]) => {
      register(groups)
      const onRowClick = vi.fn()
      render(
        <DataTableRoot data={data} columns={columns}>
          <DataTableViewMenu />
          <DataTableClearFilter />
          <DataTableExportButton />
          <DataTableRowDndProvider data={data} onReorder={noop}>
            <DataTableColumnDndProvider
              columnOrder={columnOrder}
              onColumnOrderChange={noop}
            >
              <DataTable height={600}>
                <DataTableColumnResize />
                <Header />
                <Body onRowClick={onRowClick} />
              </DataTable>
            </DataTableColumnDndProvider>
          </DataTableRowDndProvider>
        </DataTableRoot>,
      )
      fireEvent.click(screen.getByText("Bob"))
      expect(onRowClick.mock.calls[0][0]).toEqual(data[1])
      expect(screen.getByText("Ada")).not.toBeNull()
    },
  )

  it("renders the empty states", () => {
    register(groups)
    const { container } = render(
      <DataTableRoot data={[] as Row[]} columns={columns}>
        <DataTable>
          <DataTableHeader />
          <DataTableBody>
            <DataTableEmptyBody>Nothing here</DataTableEmptyBody>
          </DataTableBody>
        </DataTable>
        <DataTable height={600}>
          <DataTableVirtualizedHeader />
          <DataTableVirtualizedBody>
            <DataTableVirtualizedEmptyBody>
              Nothing here
            </DataTableVirtualizedEmptyBody>
          </DataTableVirtualizedBody>
        </DataTable>
      </DataTableRoot>,
    )
    expect(container.textContent!.match(/Nothing here/g)).toHaveLength(2)
  })
})

// Each feature does its job when it is the only group registered.
const ALONE: Record<
  string,
  { groups: Groups; use: (table: Table) => void; expected: string[] }
> = {
  sorting: {
    groups: { sortingFeatures },
    use: table => table.getColumn("name")!.toggleSorting(true),
    expected: ["Bob", "Ada"],
  },
  "column filtering": {
    groups: { filteringFeatures },
    use: table => table.getColumn("name")!.setFilterValue("Bob"),
    expected: ["Bob"],
  },
  "global filtering": {
    groups: { filteringFeatures },
    use: table => table.setGlobalFilter("Ada"),
    expected: ["Ada"],
  },
  pagination: {
    groups: { paginationFeatures },
    use: table => table.setPagination({ pageIndex: 1, pageSize: 1 }),
    expected: ["Bob"],
  },
  expanding: {
    groups: { expandingFeatures },
    use: table => table.getRowModel().rows[0]!.toggleExpanded(true),
    expected: ["Ada", "About Ada", "Bob"],
  },
  grouping: {
    groups: { groupingFeatures },
    use: table => table.setGrouping(["name"]),
    expected: ["Ada(1)", "Bob(1)"],
  },
}

describe("each feature on its own", () => {
  let table: Table
  function Grab() {
    table = useDataTable<Row>().table
    return null
  }
  function setup(groups: Groups) {
    register(groups)
    const { container } = render(
      <DataTableRoot
        data={data}
        columns={columns}
        getRowCanExpand={() => true}
        config={{
          enableSorting: true,
          enableFilters: true,
          enablePagination: true,
          enableRowSelection: true,
          enableExpanding: true,
          enableGrouping: true,
        }}
      >
        <Grab />
        <DataTable>
          <DataTableHeader />
          <DataTableBody />
        </DataTable>
      </DataTableRoot>,
    )
    return () => [...container.querySelectorAll("tbody tr")]
  }

  it.each(Object.entries(ALONE))("%s works", (_name, feature) => {
    const rows = setup(feature.groups)
    act(() => feature.use(table))
    expect(rows().map(row => row.textContent)).toEqual(feature.expected)
  })

  it("selection works", () => {
    const rows = setup({ selectionFeatures })
    act(() => table.getRowModel().rows[1]!.toggleSelected(true))
    expect(rows().map(row => row.getAttribute("data-state"))).toEqual([
      null,
      "selected",
    ])
  })
})

describe("sort pieces outside DataTableRoot", () => {
  function OwnTable({ passTable }: { passTable: boolean }) {
    const table = useTable({ features: registered.features, data, columns })
    const column = table.getColumn("name")!
    return (
      <TableColumnSortMenu
        column={column}
        table={passTable ? table : undefined}
      />
    )
  }

  it.each([true, false])("renders with table passed: %s", passTable => {
    render(<OwnTable passTable={passTable} />)
    expect(screen.getByText("Sort column")).not.toBeNull()
    expect(TableColumnSortOptions).toBeTypeOf("function")
  })
})
