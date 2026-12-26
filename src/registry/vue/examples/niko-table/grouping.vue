<script setup lang="ts">
import { ref } from "vue"
import {
  ChevronsDownUp,
  ChevronsUpDown,
  PackageSearch,
  SearchX,
} from "@lucide/vue"
import type { ExpandedState, GroupingState } from "@tanstack/vue-table"
import DataTableColumnActions from "@/components/niko-table/components/DataTableColumnActions.vue"
import DataTableColumnGroupOptions from "@/components/niko-table/components/DataTableColumnGroupOptions.vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnSortOptions from "@/components/niko-table/components/DataTableColumnSortOptions.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTableEmptyDescription from "@/components/niko-table/components/DataTableEmptyDescription.vue"
import DataTableEmptyFilteredMessage from "@/components/niko-table/components/DataTableEmptyFilteredMessage.vue"
import DataTableEmptyIcon from "@/components/niko-table/components/DataTableEmptyIcon.vue"
import DataTableEmptyMessage from "@/components/niko-table/components/DataTableEmptyMessage.vue"
import DataTableEmptyTitle from "@/components/niko-table/components/DataTableEmptyTitle.vue"
import DataTableGroupedRows from "@/components/niko-table/components/DataTableGroupedRows.vue"
import DataTablePagination from "@/components/niko-table/components/DataTablePagination.vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import DataTableToolbarSection from "@/components/niko-table/components/DataTableToolbarSection.vue"
import DataTableViewMenu from "@/components/niko-table/components/DataTableViewMenu.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import type { DataTableColumns } from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import TableStateCard from "./shared/TableStateCard.vue"

type Order = {
  id: string
  customer: string
  product: string
  amount: number
  status: "pending" | "shipped" | "delivered" | "cancelled"
  date: string
  region: string
}

const STATUS_VARIANT = {
  delivered: "default",
  shipped: "secondary",
  pending: "outline",
  cancelled: "destructive",
} as const

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
})
const inUTC = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(date).toLocaleDateString("en-US", { timeZone: "UTC", ...options })

const columns: DataTableColumns<Order> = [
  {
    accessorKey: "id",
    size: 110,
    enableGrouping: false,
    meta: { label: "Order ID" },
  },
  { accessorKey: "customer", size: 160, enableGrouping: false },
  { accessorKey: "region", size: 200 },
  { accessorKey: "status", size: 120 },
  {
    accessorKey: "date",
    size: 140,
    // Group by month, not by day.
    getGroupingValue: order => order.date.slice(0, 7),
    meta: { variant: "date" },
  },
  { accessorKey: "product", size: 180, enableGrouping: false },
  {
    accessorKey: "amount",
    size: 120,
    enableGrouping: false,
    // What a group's own row shows: the sum of its orders.
    aggregationFn: "sum",
    meta: { variant: "number" },
  },
]

const data: Order[] = [
  {
    id: "ORD-001",
    customer: "John Doe",
    product: "Premium Widget",
    amount: 299.99,
    status: "delivered",
    date: "2024-01-15",
    region: "North America",
  },
  {
    id: "ORD-002",
    customer: "Jane Smith",
    product: "Basic Kit",
    amount: 149.5,
    status: "shipped",
    date: "2024-01-18",
    region: "Europe",
  },
  {
    id: "ORD-003",
    customer: "Bob Johnson",
    product: "Pro Bundle",
    amount: 599.0,
    status: "pending",
    date: "2024-01-20",
    region: "Asia Pacific",
  },
  {
    id: "ORD-004",
    customer: "Alice Williams",
    product: "Starter Pack",
    amount: 79.99,
    status: "delivered",
    date: "2024-01-22",
    region: "North America",
  },
  {
    id: "ORD-005",
    customer: "Charlie Brown",
    product: "Enterprise Suite",
    amount: 1299.0,
    status: "shipped",
    date: "2024-01-25",
    region: "Europe",
  },
  {
    id: "ORD-006",
    customer: "Diana Prince",
    product: "Premium Widget",
    amount: 299.99,
    status: "cancelled",
    date: "2024-01-28",
    region: "Asia Pacific",
  },
  {
    id: "ORD-007",
    customer: "Ethan Hunt",
    product: "Basic Kit",
    amount: 149.5,
    status: "pending",
    date: "2024-02-01",
    region: "North America",
  },
  {
    id: "ORD-008",
    customer: "Fiona Green",
    product: "Pro Bundle",
    amount: 599.0,
    status: "delivered",
    date: "2024-02-05",
    region: "Europe",
  },
  {
    id: "ORD-009",
    customer: "George Miller",
    product: "Starter Pack",
    amount: 79.99,
    status: "shipped",
    date: "2024-02-08",
    region: "Asia Pacific",
  },
  {
    id: "ORD-010",
    customer: "Hannah Lee",
    product: "Enterprise Suite",
    amount: 1299.0,
    status: "delivered",
    date: "2024-02-12",
    region: "North America",
  },
  {
    id: "ORD-011",
    customer: "Ivan Petrov",
    product: "Premium Widget",
    amount: 299.99,
    status: "shipped",
    date: "2024-02-14",
    region: "Europe",
  },
  {
    id: "ORD-012",
    customer: "Julia Ross",
    product: "Basic Kit",
    amount: 149.5,
    status: "delivered",
    date: "2024-03-01",
    region: "North America",
  },
]

const grouping = ref<GroupingState>(["region"])
const expanded = ref<ExpandedState>(true)
</script>

<template>
  <DataTableRoot
    v-model:grouping="grouping"
    v-model:expanded="expanded"
    :data="data"
    :columns="columns"
  >
    <!-- The group choice hides itself on columns that cannot group. -->
    <template #header>
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnActions>
          <DataTableColumnSortOptions />
          <DataTableColumnGroupOptions />
        </DataTableColumnActions>
      </DataTableColumnHeader>
    </template>
    <template #status-cell="{ row }">
      <Badge :variant="STATUS_VARIANT[row.original.status]">{{
        row.original.status
      }}</Badge>
    </template>
    <template #date-cell="{ row }">
      {{
        row.getIsGrouped()
          ? inUTC(row.original.date, { year: "numeric", month: "long" })
          : inUTC(row.original.date, { dateStyle: "medium" })
      }}
    </template>
    <template #amount-cell="{ row }">{{
      usd.format(row.original.amount)
    }}</template>
    <template #amount-aggregated="{ getValue }">
      <span class="font-medium tabular-nums">{{
        usd.format(Number(getValue()))
      }}</span>
    </template>

    <DataTableToolbarSection class="justify-between">
      <DataTableSearchFilter placeholder="Search orders..." />
      <div class="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          :disabled="!grouping.length"
          @click="expanded = true"
        >
          <ChevronsUpDown class="mr-2 size-4" />
          Expand All
        </Button>
        <Button
          size="sm"
          variant="outline"
          :disabled="!grouping.length"
          @click="expanded = {}"
        >
          <ChevronsDownUp class="mr-2 size-4" />
          Collapse All
        </Button>
        <DataTableViewMenu />
      </div>
    </DataTableToolbarSection>
    <!-- Open groups scroll in here instead of making the page longer. -->
    <DataTable :max-height="420">
      <DataTableHeader />
      <DataTableBody>
        <!-- Turns grouping on and draws a row for each group. -->
        <DataTableGroupedRows />
        <DataTableEmptyBody>
          <DataTableEmptyMessage>
            <DataTableEmptyIcon
              ><PackageSearch class="size-12"
            /></DataTableEmptyIcon>
            <DataTableEmptyTitle>No orders found</DataTableEmptyTitle>
            <DataTableEmptyDescription
              >There are no orders to display at this
              time.</DataTableEmptyDescription
            >
          </DataTableEmptyMessage>
          <DataTableEmptyFilteredMessage>
            <DataTableEmptyIcon><SearchX class="size-12" /></DataTableEmptyIcon>
            <DataTableEmptyTitle>No matches found</DataTableEmptyTitle>
            <DataTableEmptyDescription
              >Try adjusting your search to find what you're looking
              for.</DataTableEmptyDescription
            >
          </DataTableEmptyFilteredMessage>
        </DataTableEmptyBody>
      </DataTableBody>
    </DataTable>
    <DataTablePagination />
    <TableStateCard />
  </DataTableRoot>
</template>
