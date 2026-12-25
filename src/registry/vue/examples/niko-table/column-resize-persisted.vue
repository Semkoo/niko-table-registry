<script setup lang="ts">
import { computed, h } from "vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnResize from "@/components/niko-table/components/DataTableColumnResize.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import { useColumnSizingPersistence } from "@/components/niko-table/lib/use-column-sizing-persistence"
import type { DataTableColumns } from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

type Order = {
  id: string
  customer: string
  email: string
  product: string
  amount: number
  status: "pending" | "shipped" | "delivered"
}

const titleHeader = () =>
  h(DataTableColumnHeader, () => h(DataTableColumnTitle))

const columns: DataTableColumns<Order> = [
  {
    accessorKey: "id",
    size: 110,
    header: titleHeader,
    meta: { label: "Order ID" },
  },
  { accessorKey: "customer", size: 160, header: titleHeader },
  { accessorKey: "email", size: 220, header: titleHeader },
  { accessorKey: "product", size: 180, header: titleHeader },
  {
    accessorKey: "status",
    size: 120,
    header: titleHeader,
    cell: ({ row }) =>
      h(Badge, { variant: "secondary" }, () => row.original.status),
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
  },
  {
    id: "ORD-002",
    customer: "Jane Smith",
    email: "jane.smith@example.com",
    product: "Basic Kit",
    amount: 149.5,
    status: "shipped",
  },
  {
    id: "ORD-003",
    customer: "Bob Johnson",
    email: "bob.johnson@example.com",
    product: "Pro Bundle",
    amount: 599.0,
    status: "pending",
  },
  {
    id: "ORD-004",
    customer: "Alice Williams",
    email: "alice.williams@example.com",
    product: "Starter Pack",
    amount: 79.99,
    status: "delivered",
  },
  {
    id: "ORD-005",
    customer: "Charlie Brown",
    email: "charlie.brown@example.com",
    product: "Enterprise Suite",
    amount: 1299.0,
    status: "shipped",
  },
]

const { columnSizing, resetColumnSizing } = useColumnSizingPersistence(
  "niko-table:vue-column-resize-demo",
)
const savedCount = computed(() => Object.keys(columnSizing.value).length)
</script>

<template>
  <DataTableRoot
    v-model:column-sizing="columnSizing"
    :data="data"
    :columns="columns"
  >
    <DataTableColumnResize />
    <div class="flex items-center justify-between gap-4">
      <p class="text-sm text-muted-foreground">
        {{
          savedCount
            ? `${savedCount} saved. Reload the page: they stay.`
            : "Resize a column, then reload the page."
        }}
      </p>
      <Button size="sm" variant="outline" @click="resetColumnSizing">
        Reset widths
      </Button>
    </div>
    <DataTable>
      <DataTableHeader />
      <DataTableBody />
    </DataTable>
  </DataTableRoot>
</template>
