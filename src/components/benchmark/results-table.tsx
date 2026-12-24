import type { ReactNode } from "react"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTable } from "@/components/niko-table/core/data-table"
import {
  DataTableBody,
  DataTableHeader,
} from "@/components/niko-table/core/data-table-structure"
import { DataTableColumnHeader } from "@/components/niko-table/components/data-table-column-header"
import { DataTableColumnSortMenu } from "@/components/niko-table/components/data-table-column-sort"
import { DataTableColumnTitle } from "@/components/niko-table/components/data-table-column-title"
import { DataTableFacetedFilter } from "@/components/niko-table/components/data-table-faceted-filter"
import { DataTableToolbarSection } from "@/components/niko-table/components/data-table-toolbar-section"
import { FILTER_VARIANTS } from "@/components/niko-table/lib/constants"
import type { DataTableColumnDef } from "@/components/niko-table/types"
import { gridResults, tableResults } from "@/data/performance-results"

const header = () => (
  <DataTableColumnHeader>
    <DataTableColumnTitle />
    <DataTableColumnSortMenu variant={FILTER_VARIANTS.NUMBER} />
  </DataTableColumnHeader>
)

type Setup = { base: string; rows: number }

function setupColumns<T extends Setup>(): DataTableColumnDef<T>[] {
  return [
    {
      id: "rows",
      accessorFn: row => row.rows,
      header,
      meta: {
        label: "Rows",
        formatOptionLabel: value => Number(value).toLocaleString("en-US"),
      },
      cell: ({ row }) => row.original.rows.toLocaleString("en-US"),
    },
    {
      id: "base",
      accessorFn: row => row.base,
      header: () => (
        <DataTableColumnHeader>
          <DataTableColumnTitle />
        </DataTableColumnHeader>
      ),
      meta: { label: "Base" },
    },
  ]
}

/** One column of times. 0 is under 16ms, the shortest the browser reports. */
function time<T extends Setup>(
  id: keyof T & string,
  label: string,
): DataTableColumnDef<T> {
  return {
    id,
    accessorFn: row => row[id],
    header,
    meta: { label },
    cell: ({ row }) => `${row.original[id] || "under 16"} ms`,
  }
}

const gridColumns: DataTableColumnDef<(typeof gridResults)[number]>[] = [
  ...setupColumns<(typeof gridResults)[number]>(),
  time("click", "Click a cell"),
  time("edit", "Start edit"),
  time("save", "Save a cell"),
  time("tick", "Tick a row"),
  time("selectAll", "Select all"),
  time("sort", "Sort"),
  time("filter", "Filter"),
  time("typing", "Letter shows"),
  time("search", "Rows follow a search"),
]

const tableColumns: DataTableColumnDef<(typeof tableResults)[number]>[] = [
  ...setupColumns<(typeof tableResults)[number]>(),
  time("nextPage", "Next page"),
  time("sort", "Sort"),
  time("filter", "Filter"),
  time("typing", "Letter shows"),
  time("search", "Rows follow a search"),
]

const initialState = {
  columnFilters: [{ id: "base", value: ["Base UI"] }],
  pagination: { pageIndex: 0, pageSize: 20 },
}

function ResultsFrame({ children }: { children: ReactNode }) {
  return <div className="nt-frame space-y-3 p-3">{children}</div>
}

function Results() {
  return (
    <>
      <DataTableToolbarSection className="px-0">
        <DataTableFacetedFilter accessorKey="base" multiple />
        <DataTableFacetedFilter accessorKey="rows" multiple />
      </DataTableToolbarSection>
      <DataTable>
        <DataTableHeader />
        <DataTableBody />
      </DataTable>
    </>
  )
}

/** Our Niko Grid numbers, in a Niko Table. */
export function GridResults() {
  return (
    <ResultsFrame>
      <DataTableRoot
        data={gridResults}
        columns={gridColumns}
        initialState={initialState}
        config={{ enableFilters: true }}
      >
        <Results />
      </DataTableRoot>
    </ResultsFrame>
  )
}

/** Our Niko Table numbers, in a Niko Table. */
export function TableResults() {
  return (
    <ResultsFrame>
      <DataTableRoot
        data={tableResults}
        columns={tableColumns}
        initialState={initialState}
        config={{ enableFilters: true }}
      >
        <Results />
      </DataTableRoot>
    </ResultsFrame>
  )
}
