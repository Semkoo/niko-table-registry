"use client"

/**
 * Niko Table as the Performance page's benchmark runs it: a virtualized table
 * with search, a faceted filter, sorting and row selection.
 */
import * as React from "react"
import { DataTableColumnHeader } from "@/components/niko-table/components/data-table-column-header"
import { DataTableColumnSortMenu } from "@/components/niko-table/components/data-table-column-sort"
import { DataTableColumnTitle } from "@/components/niko-table/components/data-table-column-title"
import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import {
  DataTableVirtualizedBody,
  DataTableVirtualizedHeader,
} from "@/components/niko-table/core/data-table-virtualized-structure"
import { FILTER_VARIANTS } from "@/components/niko-table/lib/constants"
import type { DataTableColumnDef } from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"
import { selectColumn } from "./benchmark/select-column"
import {
  BenchmarkTableCommands,
  BenchmarkTarget,
  BenchmarkToolbar,
  COLUMNS,
  FIRST_ROWS,
  ROW_HEIGHT,
} from "./benchmark/shared"

type Person = { id: string } & Record<string, string | number>

const makeRows = (count: number) =>
  Array.from({ length: count }, (_, i) => {
    const row: Person = { id: `row-${i}` }
    for (const { id, type, value } of COLUMNS)
      row[id] = type === "number" ? Number(value(i)) : value(i)
    return row
  })

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
})

const columns: DataTableColumnDef<Person>[] = [
  selectColumn<Person>(),
  ...COLUMNS.map(({ id, label, size, type }): DataTableColumnDef<Person> => ({
    accessorKey: id,
    size,
    header: () => (
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
      </DataTableColumnHeader>
    ),
    meta: {
      label,
      variant:
        type === "select"
          ? FILTER_VARIANTS.MULTI_SELECT
          : type === "number"
            ? FILTER_VARIANTS.NUMBER
            : FILTER_VARIANTS.TEXT,
    },
    cell: ({ row }) => {
      const value = row.getValue(id) as string | number
      if (id === "status") return <Badge variant="outline">{value}</Badge>
      if (id === "salary") return usd.format(Number(value))
      if (type === "checkbox") return value === "true" ? "Yes" : "No"
      return value
    },
  })),
]

const INITIAL_ROWS = makeRows(FIRST_ROWS)

export function BenchmarkTable() {
  const [rows, setRows] = React.useState(INITIAL_ROWS)
  return (
    <DataTableRoot
      data={rows}
      columns={columns}
      getRowId={row => row.id}
      // The filters sit in BenchmarkToolbar, where the table cannot see them.
      config={{ enableFilters: true }}
    >
      <BenchmarkTarget
        commands={{ rows: count => setRows(makeRows(Number(count))) }}
      />
      <BenchmarkTableCommands />
      <BenchmarkToolbar />
      <DataTable height={420}>
        <DataTableVirtualizedHeader />
        <DataTableVirtualizedBody estimateSize={ROW_HEIGHT} fixedRowHeight />
      </DataTable>
    </DataTableRoot>
  )
}
