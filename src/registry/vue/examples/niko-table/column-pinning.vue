<script setup lang="ts">
import { h, ref } from "vue"
import { MoreHorizontal, PackageSearch, SearchX } from "@lucide/vue"
import type { ColumnPinningState } from "@tanstack/vue-table"
import DataTableColumnActions from "@/components/niko-table/components/DataTableColumnActions.vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnPinOptions from "@/components/niko-table/components/DataTableColumnPinOptions.vue"
import DataTableColumnSortOptions from "@/components/niko-table/components/DataTableColumnSortOptions.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTableEmptyDescription from "@/components/niko-table/components/DataTableEmptyDescription.vue"
import DataTableEmptyFilteredMessage from "@/components/niko-table/components/DataTableEmptyFilteredMessage.vue"
import DataTableEmptyIcon from "@/components/niko-table/components/DataTableEmptyIcon.vue"
import DataTableEmptyMessage from "@/components/niko-table/components/DataTableEmptyMessage.vue"
import DataTableEmptyTitle from "@/components/niko-table/components/DataTableEmptyTitle.vue"
import DataTablePagination from "@/components/niko-table/components/DataTablePagination.vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import DataTableToolbarSection from "@/components/niko-table/components/DataTableToolbarSection.vue"
import DataTableViewMenu from "@/components/niko-table/components/DataTableViewMenu.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import { FILTER_VARIANTS } from "@/components/niko-table/lib/constants"
import type { DataTableColumns } from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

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

const pinHeader = () =>
  h(DataTableColumnHeader, () => [
    h(DataTableColumnTitle),
    h(DataTableColumnActions, () => [
      h(DataTableColumnSortOptions),
      h(DataTableColumnPinOptions),
    ]),
  ])

const columns: DataTableColumns<Order> = [
  {
    accessorKey: "id",
    size: 110,
    header: pinHeader,
    meta: { label: "Order ID" },
  },
  { accessorKey: "customer", size: 160, header: pinHeader },
  { accessorKey: "product", size: 180, header: pinHeader },
  {
    accessorKey: "amount",
    size: 120,
    header: pinHeader,
    meta: { variant: FILTER_VARIANTS.NUMBER },
    cell: ({ row }) =>
      row.original.amount.toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
      }),
  },
  {
    accessorKey: "status",
    size: 120,
    header: pinHeader,
    cell: ({ row }) =>
      h(
        Badge,
        { variant: STATUS_VARIANT[row.original.status] },
        () => row.original.status,
      ),
  },
  {
    accessorKey: "date",
    size: 130,
    header: pinHeader,
    meta: { variant: FILTER_VARIANTS.DATE },
    cell: ({ row }) =>
      new Date(row.original.date).toLocaleDateString("en-US", {
        timeZone: "UTC",
      }),
  },
  { accessorKey: "region", size: 140, header: pinHeader },
  {
    id: "actions",
    size: 70,
    enableSorting: false,
    enableHiding: false,
    cell: ({ row }) =>
      h(DropdownMenu, () => [
        h(DropdownMenuTrigger, { asChild: true }, () =>
          h(
            Button,
            {
              variant: "ghost",
              size: "icon",
              class: "size-8",
              "aria-label": `Open actions for ${row.original.id}`,
            },
            () => h(MoreHorizontal),
          ),
        ),
        h(DropdownMenuContent, { align: "end" }, () => [
          h(DropdownMenuItem, () => "View order"),
          h(DropdownMenuItem, () => "Track shipment"),
        ]),
      ]),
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
]

const columnPinning = ref<ColumnPinningState>({
  start: ["id"],
  end: ["actions"],
})
</script>

<template>
  <DataTableRoot
    v-model:column-pinning="columnPinning"
    :data="data"
    :columns="columns"
  >
    <DataTableToolbarSection class="justify-between">
      <DataTableSearchFilter placeholder="Search orders..." />
      <DataTableViewMenu />
    </DataTableToolbarSection>
    <DataTable>
      <DataTableHeader />
      <DataTableBody>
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
  </DataTableRoot>
</template>
