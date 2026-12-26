<script setup lang="ts">
import { ChevronDown, ChevronRight, SearchX, UserSearch } from "@lucide/vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnSortMenu from "@/components/niko-table/components/DataTableColumnSortMenu.vue"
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
import type { DataTableColumns } from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import TableStateCard from "./shared/TableStateCard.vue"

type OrderItem = {
  id: string
  productName: string
  category: string
  price: number
  quantity: number
}

type Order = {
  id: string
  orderNumber: string
  customer: string
  email: string
  total: number
  status: "pending" | "processing" | "shipped" | "delivered" | "cancelled"
  date: string
  items: OrderItem[]
}

const usd = (amount: number) => `$${amount.toFixed(2)}`

const STATUS_VARIANT = {
  delivered: "default",
  shipped: "secondary",
  processing: "outline",
  pending: "destructive",
  cancelled: "destructive",
} as const

const day = (date: string) =>
  new Date(date).toLocaleDateString("en-US", { timeZone: "UTC" })

const columns: DataTableColumns<Order> = [
  { id: "expand", size: 50, enableSorting: false, enableHiding: false },
  { accessorKey: "orderNumber", meta: { label: "Order #" } },
  { accessorKey: "customer", meta: { variant: "text" } },
  {
    id: "items",
    accessorFn: order => order.items.length,
    meta: { variant: "number" },
  },
  { accessorKey: "date", meta: { variant: "date" } },
  { accessorKey: "total", meta: { variant: "number" } },
  { accessorKey: "status", meta: { variant: "text" } },
]

const data: Order[] = [
  {
    id: "1",
    orderNumber: "ORD-001",
    customer: "John Smith",
    email: "john@example.com",
    total: 459.97,
    status: "shipped",
    date: "2024-01-15",
    items: [
      {
        id: "1-1",
        productName: "Wireless Headphones",
        category: "Electronics",
        price: 199.99,
        quantity: 1,
      },
      {
        id: "1-2",
        productName: "Phone Case",
        category: "Accessories",
        price: 29.99,
        quantity: 2,
      },
      {
        id: "1-3",
        productName: "Screen Protector",
        category: "Accessories",
        price: 19.99,
        quantity: 1,
      },
    ],
  },
  {
    id: "2",
    orderNumber: "ORD-002",
    customer: "Sarah Johnson",
    email: "sarah@example.com",
    total: 249.48,
    status: "processing",
    date: "2024-01-16",
    items: [
      {
        id: "2-1",
        productName: "Running Shoes",
        category: "Sports",
        price: 89.99,
        quantity: 1,
      },
      {
        id: "2-2",
        productName: "Sports Socks",
        category: "Sports",
        price: 19.99,
        quantity: 3,
      },
      {
        id: "2-3",
        productName: "Water Bottle",
        category: "Sports",
        price: 24.99,
        quantity: 1,
      },
    ],
  },
  {
    id: "3",
    orderNumber: "ORD-003",
    customer: "Mike Davis",
    email: "mike@example.com",
    total: 189.97,
    status: "delivered",
    date: "2024-01-14",
    items: [
      {
        id: "3-1",
        productName: "Coffee Maker",
        category: "Home",
        price: 129.99,
        quantity: 1,
      },
      {
        id: "3-2",
        productName: "Coffee Beans",
        category: "Food",
        price: 24.99,
        quantity: 1,
      },
      {
        id: "3-3",
        productName: "Coffee Grinder",
        category: "Home",
        price: 49.99,
        quantity: 1,
      },
    ],
  },
  {
    id: "4",
    orderNumber: "ORD-004",
    customer: "Emily Wilson",
    email: "emily@example.com",
    total: 299.97,
    status: "cancelled",
    date: "2024-01-13",
    items: [
      {
        id: "4-1",
        productName: "Laptop Stand",
        category: "Electronics",
        price: 99.99,
        quantity: 1,
      },
      {
        id: "4-2",
        productName: "Wireless Mouse",
        category: "Electronics",
        price: 49.99,
        quantity: 1,
      },
      {
        id: "4-3",
        productName: "Keyboard",
        category: "Electronics",
        price: 79.99,
        quantity: 1,
      },
    ],
  },
]
</script>

<template>
  <!-- Leave get-row-can-expand out and every row can open. -->
  <DataTableRoot
    :data="data"
    :columns="columns"
    :get-row-can-expand="row => row.original.items.length > 0"
  >
    <template #header>
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
      </DataTableColumnHeader>
    </template>
    <template #expand-header><span class="sr-only">Details</span></template>
    <template #expand-cell="{ row }">
      <Button
        v-if="row.getCanExpand()"
        variant="ghost"
        size="icon-sm"
        :aria-expanded="row.getIsExpanded()"
        :aria-label="`Details of ${row.original.orderNumber}`"
        @click="row.toggleExpanded()"
      >
        <ChevronDown v-if="row.getIsExpanded()" />
        <ChevronRight v-else />
      </Button>
    </template>
    <template #orderNumber-cell="{ row }">
      <span class="font-mono font-medium">{{ row.original.orderNumber }}</span>
    </template>
    <template #customer-cell="{ row }">
      <div class="font-medium">{{ row.original.customer }}</div>
      <div class="text-sm text-muted-foreground">{{ row.original.email }}</div>
    </template>
    <template #date-cell="{ row }">{{ day(row.original.date) }}</template>
    <template #total-cell="{ row }"
      ><span class="font-mono">{{ usd(row.original.total) }}</span></template
    >
    <template #status-cell="{ row }">
      <Badge :variant="STATUS_VARIANT[row.original.status]">{{
        row.original.status
      }}</Badge>
    </template>

    <!-- What an open row shows. This slot turns row expansion on. -->
    <template #expanded="{ row }">
      <div class="space-y-2 bg-muted/30 p-6">
        <h3 class="font-semibold">Order Items</h3>
        <div
          v-for="item in row.original.items"
          :key="item.id"
          class="flex items-center justify-between gap-4 rounded-lg border bg-card p-3"
        >
          <div>
            <div class="font-medium">{{ item.productName }}</div>
            <div class="text-sm text-muted-foreground">
              {{ item.category }}, qty {{ item.quantity }}
            </div>
          </div>
          <span class="font-mono font-medium">{{ usd(item.price) }}</span>
        </div>
        <div class="flex justify-between pt-2 font-medium">
          <span>Total</span>
          <span class="font-mono">{{ usd(row.original.total) }}</span>
        </div>
      </div>
    </template>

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
              ><UserSearch class="size-12"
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
