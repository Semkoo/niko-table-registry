import { SearchX } from "lucide-react"
import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import {
  DataTableBody,
  DataTableEmptyBody,
  DataTableHeader,
} from "@/components/niko-table/core/data-table-structure"
import { DataTableClearFilter } from "@/components/niko-table/components/data-table-clear-filter"
import { DataTableColumnHeader } from "@/components/niko-table/components/data-table-column-header"
import { DataTableColumnSortMenu } from "@/components/niko-table/components/data-table-column-sort"
import { DataTableColumnTitle } from "@/components/niko-table/components/data-table-column-title"
import {
  DataTableEmptyFilteredMessage,
  DataTableEmptyIcon,
  DataTableEmptyTitle,
} from "@/components/niko-table/components/data-table-empty-state"
import { DataTableFacetedFilter } from "@/components/niko-table/components/data-table-faceted-filter"
import { DataTablePagination } from "@/components/niko-table/components/data-table-pagination"
import { DataTableSearchFilter } from "@/components/niko-table/components/data-table-search-filter"
import { DataTableToolbarSection } from "@/components/niko-table/components/data-table-toolbar-section"
import { DataTableViewMenu } from "@/components/niko-table/components/data-table-view-menu"
import { FILTER_VARIANTS } from "@/components/niko-table/lib/constants"
import type { DataTableColumnDef } from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"
import { CopyCsvButton, DownloadCsvButton } from "./csv-buttons"

// Starter page: replace the type, the rows and the columns with the real ones.
type Order = {
  id: string
  customer: string
  status: "paid" | "pending" | "refunded"
  total: number
}

const statusOptions = [
  { label: "Paid", value: "paid" },
  { label: "Pending", value: "pending" },
  { label: "Refunded", value: "refunded" },
]

const customers = ["Ada Fisher", "Bo Lindqvist", "Carmen Diaz", "Dev Patel"]

const orders: Order[] = Array.from({ length: 120 }, (_, i) => ({
  id: `ORD-${1001 + i}`,
  customer: customers[i % 4],
  status: (["paid", "paid", "pending", "refunded", "paid"] as const)[i % 5],
  total: 20 + ((i * 37) % 480),
}))

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
})

const columns: DataTableColumnDef<Order>[] = [
  {
    accessorKey: "id",
    header: () => (
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu variant={FILTER_VARIANTS.TEXT} />
      </DataTableColumnHeader>
    ),
    meta: { label: "Order" },
  },
  {
    accessorKey: "customer",
    header: () => (
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu variant={FILTER_VARIANTS.TEXT} />
      </DataTableColumnHeader>
    ),
    meta: { label: "Customer" },
  },
  {
    accessorKey: "status",
    header: () => (
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu variant={FILTER_VARIANTS.TEXT} />
      </DataTableColumnHeader>
    ),
    meta: { label: "Status", options: statusOptions },
    cell: ({ row }) => (
      <Badge variant={row.original.status === "paid" ? "default" : "secondary"}>
        {statusOptions.find(o => o.value === row.original.status)?.label}
      </Badge>
    ),
  },
  {
    accessorKey: "total",
    header: () => (
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu variant={FILTER_VARIANTS.NUMBER} />
      </DataTableColumnHeader>
    ),
    meta: { label: "Total" },
    cell: ({ row }) => (
      <span className="tabular-nums">{money.format(row.original.total)}</span>
    ),
  },
]

export default function App() {
  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4 sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight">Orders</h1>
      <DataTableRoot data={orders} columns={columns} getRowId={row => row.id}>
        <DataTableToolbarSection className="flex-wrap">
          <DataTableSearchFilter
            placeholder="Search orders"
            className="min-w-48"
          />
          <DataTableFacetedFilter
            accessorKey="status"
            title="Status"
            options={statusOptions}
            multiple
          />
          <DataTableClearFilter />
          <DataTableViewMenu />
          <CopyCsvButton />
          <DownloadCsvButton filename="orders" />
        </DataTableToolbarSection>
        <DataTable>
          <DataTableHeader />
          <DataTableBody>
            <DataTableEmptyBody>
              <DataTableEmptyIcon>
                <SearchX />
              </DataTableEmptyIcon>
              <DataTableEmptyTitle>No orders</DataTableEmptyTitle>
              <DataTableEmptyFilteredMessage>
                No order matches these filters.
              </DataTableEmptyFilteredMessage>
            </DataTableEmptyBody>
          </DataTableBody>
        </DataTable>
        <DataTablePagination />
      </DataTableRoot>
    </main>
  )
}
