<script setup lang="ts">
import { h } from "vue"
import { MoreHorizontal, PackageSearch, SearchX } from "@lucide/vue"
import DataTableColumnActions from "@/components/niko-table/components/DataTableColumnActions.vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnResize from "@/components/niko-table/components/DataTableColumnResize.vue"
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
  email: string
  product: string
  amount: number
  status: "pending" | "shipped" | "delivered" | "cancelled"
  date: string
  region: string
  city: string
  payment: string
  shipping: string
  notes: string
}

const STATUS_VARIANT = {
  delivered: "default",
  shipped: "secondary",
  pending: "outline",
  cancelled: "destructive",
} as const

const sortHeader = () =>
  h(DataTableColumnHeader, () => [
    h(DataTableColumnTitle),
    h(DataTableColumnActions, () => h(DataTableColumnSortOptions)),
  ])

const columns: DataTableColumns<Order> = [
  {
    accessorKey: "id",
    size: 110,
    header: sortHeader,
    meta: { label: "Order ID" },
  },
  { accessorKey: "customer", size: 160, header: sortHeader },
  { accessorKey: "email", size: 220, header: sortHeader },
  { accessorKey: "product", size: 180, header: sortHeader },
  {
    accessorKey: "amount",
    size: 120,
    header: sortHeader,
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
    header: sortHeader,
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
    header: sortHeader,
    meta: { variant: FILTER_VARIANTS.DATE },
    cell: ({ row }) =>
      new Date(row.original.date).toLocaleDateString("en-US", {
        timeZone: "UTC",
      }),
  },
  { accessorKey: "region", size: 140, header: sortHeader },
  { accessorKey: "city", size: 140, header: sortHeader },
  { accessorKey: "payment", size: 140, header: sortHeader },
  { accessorKey: "shipping", size: 120, header: sortHeader },
  { accessorKey: "notes", size: 200, header: sortHeader },
  {
    id: "actions",
    size: 70,
    // Its edge cannot be dragged.
    enableResizing: false,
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
    email: "john.doe@example.com",
    product: "Premium Widget",
    amount: 299.99,
    status: "delivered",
    date: "2024-01-15",
    region: "North America",
    city: "New York",
    payment: "Credit Card",
    shipping: "Express",
    notes: "Leave at front desk",
  },
  {
    id: "ORD-002",
    customer: "Jane Smith",
    email: "jane.smith@example.com",
    product: "Basic Kit",
    amount: 149.5,
    status: "shipped",
    date: "2024-01-18",
    region: "Europe",
    city: "London",
    payment: "PayPal",
    shipping: "Standard",
    notes: "Gift wrap requested",
  },
  {
    id: "ORD-003",
    customer: "Bob Johnson",
    email: "bob.johnson@example.com",
    product: "Pro Bundle",
    amount: 599.0,
    status: "pending",
    date: "2024-01-20",
    region: "Asia Pacific",
    city: "Tokyo",
    payment: "Bank Transfer",
    shipping: "Economy",
    notes: "Call before delivery",
  },
  {
    id: "ORD-004",
    customer: "Alice Williams",
    email: "alice.williams@example.com",
    product: "Starter Pack",
    amount: 79.99,
    status: "delivered",
    date: "2024-01-22",
    region: "North America",
    city: "Chicago",
    payment: "Credit Card",
    shipping: "Standard",
    notes: "No special instructions",
  },
  {
    id: "ORD-005",
    customer: "Charlie Brown",
    email: "charlie.brown@example.com",
    product: "Enterprise Suite",
    amount: 1299.0,
    status: "shipped",
    date: "2024-01-25",
    region: "Europe",
    city: "Berlin",
    payment: "Invoice",
    shipping: "Express",
    notes: "Business address only",
  },
  {
    id: "ORD-006",
    customer: "Diana Prince",
    email: "diana.prince@example.com",
    product: "Premium Widget",
    amount: 299.99,
    status: "cancelled",
    date: "2024-01-28",
    region: "Asia Pacific",
    city: "Sydney",
    payment: "Credit Card",
    shipping: "Standard",
    notes: "Customer cancelled",
  },
  {
    id: "ORD-007",
    customer: "Ethan Hunt",
    email: "ethan.hunt@example.com",
    product: "Basic Kit",
    amount: 149.5,
    status: "pending",
    date: "2024-02-01",
    region: "North America",
    city: "Los Angeles",
    payment: "PayPal",
    shipping: "Express",
    notes: "Signature required",
  },
  {
    id: "ORD-008",
    customer: "Fiona Green",
    email: "fiona.green@example.com",
    product: "Pro Bundle",
    amount: 599.0,
    status: "delivered",
    date: "2024-02-05",
    region: "Europe",
    city: "Paris",
    payment: "Credit Card",
    shipping: "Standard",
    notes: "Apartment 4B",
  },
  {
    id: "ORD-009",
    customer: "George Miller",
    email: "george.miller@example.com",
    product: "Starter Pack",
    amount: 79.99,
    status: "shipped",
    date: "2024-02-08",
    region: "Asia Pacific",
    city: "Singapore",
    payment: "Bank Transfer",
    shipping: "Economy",
    notes: "Office hours only",
  },
  {
    id: "ORD-010",
    customer: "Hannah Lee",
    email: "hannah.lee@example.com",
    product: "Enterprise Suite",
    amount: 1299.0,
    status: "delivered",
    date: "2024-02-12",
    region: "North America",
    city: "Seattle",
    payment: "Invoice",
    shipping: "Express",
    notes: "Include packing slip",
  },
]
</script>

<template>
  <DataTableRoot :data="data" :columns="columns">
    <!-- Turns resizing on, for every column. -->
    <DataTableColumnResize />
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
