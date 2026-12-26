<script setup lang="ts">
import { computed, ref, shallowRef } from "vue"
import { Eye, Filter, SearchX, UserSearch } from "@lucide/vue"
import type { ColumnFiltersState } from "@tanstack/vue-table"
import DataTableAside from "@/components/niko-table/components/DataTableAside.vue"
import DataTableAsideClose from "@/components/niko-table/components/DataTableAsideClose.vue"
import DataTableAsideContent from "@/components/niko-table/components/DataTableAsideContent.vue"
import DataTableAsideHeader from "@/components/niko-table/components/DataTableAsideHeader.vue"
import DataTableAsideTitle from "@/components/niko-table/components/DataTableAsideTitle.vue"
import DataTableAsideTrigger from "@/components/niko-table/components/DataTableAsideTrigger.vue"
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
import { Checkbox } from "@/components/ui/checkbox"
import { ScrollArea } from "@/components/ui/scroll-area"
import TableStateCard from "./shared/TableStateCard.vue"

type Customer = {
  id: string
  name: string
  email: string
  company: string
  phone: string
  status: "active" | "pending" | "inactive"
  orders: number
  revenue: number
}

const data: Customer[] = [
  {
    id: "1",
    name: "John Doe",
    email: "john@example.com",
    company: "Acme Corp",
    phone: "555-0100",
    status: "active",
    orders: 42,
    revenue: 15600,
  },
  {
    id: "2",
    name: "Jane Smith",
    email: "jane@techco.com",
    company: "TechCo",
    phone: "555-0101",
    status: "active",
    orders: 28,
    revenue: 12300,
  },
  {
    id: "3",
    name: "Bob Johnson",
    email: "bob@startup.io",
    company: "StartUp Inc",
    phone: "555-0102",
    status: "pending",
    orders: 15,
    revenue: 8900,
  },
  {
    id: "4",
    name: "Alice Williams",
    email: "alice@designco.com",
    company: "DesignCo",
    phone: "555-0103",
    status: "active",
    orders: 67,
    revenue: 23400,
  },
  {
    id: "5",
    name: "Charlie Brown",
    email: "charlie@consulting.com",
    company: "Consulting LLC",
    phone: "555-0104",
    status: "inactive",
    orders: 3,
    revenue: 1200,
  },
  {
    id: "6",
    name: "Diana Prince",
    email: "diana@enterprise.com",
    company: "Enterprise Inc",
    phone: "555-0105",
    status: "active",
    orders: 89,
    revenue: 34500,
  },
  {
    id: "7",
    name: "Ethan Hunt",
    email: "ethan@mission.io",
    company: "Mission Impossible",
    phone: "555-0106",
    status: "pending",
    orders: 12,
    revenue: 5600,
  },
  {
    id: "8",
    name: "Fiona Green",
    email: "fiona@greentech.com",
    company: "GreenTech",
    phone: "555-0107",
    status: "active",
    orders: 55,
    revenue: 19800,
  },
  {
    id: "9",
    name: "George Miller",
    email: "george@media.com",
    company: "Media Corp",
    phone: "555-0108",
    status: "active",
    orders: 31,
    revenue: 14200,
  },
  {
    id: "10",
    name: "Hannah Lee",
    email: "hannah@innovation.io",
    company: "Innovation Labs",
    phone: "555-0109",
    status: "inactive",
    orders: 7,
    revenue: 2800,
  },
]

// One value for both panels, so opening one closes the other.
const panel = shallowRef<"filters" | Customer>()
const filtersOpen = computed({
  get: () => panel.value === "filters",
  set: open => (panel.value = open ? "filters" : undefined),
})
const customer = computed(() =>
  panel.value === "filters" ? undefined : panel.value,
)

const companies = [...new Set(data.map(({ company }) => company))].sort()
const columnFilters = ref<ColumnFiltersState>([])
const picked = computed(
  () => (columnFilters.value[0]?.value as string[] | undefined) ?? [],
)
function toggleCompany(company: string, isOn: boolean) {
  const others = picked.value.filter(name => name !== company)
  const value = isOn ? [...others, company] : others
  columnFilters.value = value.length ? [{ id: "company", value }] : []
}

const STATUS_VARIANT = {
  active: "default",
  pending: "secondary",
  inactive: "outline",
} as const
const usd = (amount: number) => `$${amount.toLocaleString("en-US")}`

const columns: DataTableColumns<Customer> = [
  { accessorKey: "name" },
  { accessorKey: "email" },
  { accessorKey: "company" },
  { accessorKey: "phone" },
  { accessorKey: "status" },
  { accessorKey: "orders", meta: { variant: "number" } },
  { accessorKey: "revenue", meta: { variant: "number" } },
  { id: "actions" },
]
</script>

<template>
  <DataTableRoot
    v-model:column-filters="columnFilters"
    :data="data"
    :columns="columns"
    :config="{ initialPageSize: 5 }"
  >
    <template #header>
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
      </DataTableColumnHeader>
    </template>
    <template #status-cell="{ row }">
      <Badge :variant="STATUS_VARIANT[row.original.status]">{{
        row.original.status
      }}</Badge>
    </template>
    <template #revenue-cell="{ row }">
      <span class="font-medium">{{ usd(row.original.revenue) }}</span>
    </template>
    <template #actions-header>
      <div class="text-right">Actions</div>
    </template>
    <template #actions-cell="{ row }">
      <div class="flex justify-end">
        <Button
          variant="ghost"
          size="sm"
          :aria-label="`View ${row.original.name}`"
          @click="panel = row.original"
        >
          <Eye class="mr-2 h-4 w-4" />
          View
        </Button>
      </div>
    </template>
    <DataTableToolbarSection class="justify-between">
      <div class="flex items-center gap-2">
        <DataTableAside v-model:open="filtersOpen">
          <DataTableAsideTrigger as-child>
            <Button variant="outline" size="sm">
              <Filter class="mr-2 h-4 w-4" />
              Filters
            </Button>
          </DataTableAsideTrigger>
        </DataTableAside>
        <DataTableSearchFilter placeholder="Search anything..." />
      </div>
      <DataTableViewMenu />
    </DataTableToolbarSection>

    <!-- Beside each other, or on a phone below each other. -->
    <div class="flex flex-col gap-4 sm:min-h-[600px] sm:flex-row">
      <DataTableAside v-model:open="filtersOpen" side="left">
        <DataTableAsideContent width="w-full sm:w-64" aria-label="Filters">
          <DataTableAsideHeader>
            <div class="flex items-center justify-between">
              <DataTableAsideTitle>Filters</DataTableAsideTitle>
              <DataTableAsideClose />
            </div>
          </DataTableAsideHeader>
          <h4 class="my-4 text-sm font-medium">Company</h4>
          <ScrollArea class="h-[400px]">
            <div class="flex flex-col gap-4 pr-4">
              <label
                v-for="company in companies"
                :key="company"
                class="flex items-center gap-2 text-sm leading-none font-medium"
              >
                <Checkbox
                  :model-value="picked.includes(company)"
                  @update:model-value="toggleCompany(company, $event === true)"
                />
                {{ company }}
              </label>
            </div>
          </ScrollArea>
        </DataTableAsideContent>
      </DataTableAside>

      <DataTable class="flex-1" height="100%">
        <DataTableHeader />
        <DataTableBody @row-click="(row: Customer) => (panel = row)">
          <DataTableEmptyBody>
            <DataTableEmptyMessage>
              <DataTableEmptyIcon
                ><UserSearch class="size-12"
              /></DataTableEmptyIcon>
              <DataTableEmptyTitle>No customers found</DataTableEmptyTitle>
              <DataTableEmptyDescription
                >There are no customers to display at this
                time.</DataTableEmptyDescription
              >
            </DataTableEmptyMessage>
            <DataTableEmptyFilteredMessage>
              <DataTableEmptyIcon
                ><SearchX class="size-12"
              /></DataTableEmptyIcon>
              <DataTableEmptyTitle>No matches found</DataTableEmptyTitle>
              <DataTableEmptyDescription
                >Try adjusting your search to find what you're looking
                for.</DataTableEmptyDescription
              >
            </DataTableEmptyFilteredMessage>
          </DataTableEmptyBody>
        </DataTableBody>
      </DataTable>

      <DataTableAside :open="!!customer" @update:open="panel = undefined">
        <DataTableAsideContent
          v-if="customer"
          width="w-full sm:w-64"
          aria-label="Customer"
        >
          <DataTableAsideHeader>
            <div class="flex items-center justify-between">
              <DataTableAsideTitle>{{ customer.name }}</DataTableAsideTitle>
              <DataTableAsideClose />
            </div>
            <div class="mt-2 flex gap-2">
              <Badge>Customer ID: {{ customer.id }}</Badge>
              <Badge :variant="STATUS_VARIANT[customer.status]">{{
                customer.status
              }}</Badge>
            </div>
          </DataTableAsideHeader>
          <dl class="mt-4 space-y-3 text-sm">
            <div>
              <dt class="font-medium text-muted-foreground">Email</dt>
              <dd>{{ customer.email }}</dd>
            </div>
            <div>
              <dt class="font-medium text-muted-foreground">Company</dt>
              <dd>{{ customer.company }}</dd>
            </div>
            <div>
              <dt class="font-medium text-muted-foreground">Phone</dt>
              <dd>{{ customer.phone }}</dd>
            </div>
            <div>
              <dt class="font-medium text-muted-foreground">Orders</dt>
              <dd>{{ customer.orders }}</dd>
            </div>
            <div>
              <dt class="font-medium text-muted-foreground">Revenue</dt>
              <dd>{{ usd(customer.revenue) }}</dd>
            </div>
            <div>
              <dt class="font-medium text-muted-foreground">
                Average order value
              </dt>
              <dd>{{ usd(Math.round(customer.revenue / customer.orders)) }}</dd>
            </div>
          </dl>
        </DataTableAsideContent>
      </DataTableAside>
    </div>
    <DataTablePagination :page-size-options="[5, 10, 20]" />
    <TableStateCard @reset="panel = undefined">
      <dt>Open customer:</dt>
      <dd>{{ customer?.name ?? "None" }}</dd>
    </TableStateCard>
  </DataTableRoot>
</template>
