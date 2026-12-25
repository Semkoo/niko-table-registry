<script setup lang="ts">
import { computed, h, ref, shallowRef } from "vue"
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

type Customer = {
  id: string
  name: string
  email: string
  company: string
  phone: string
}

const data: Customer[] = [
  {
    id: "1",
    name: "John Doe",
    email: "john@example.com",
    company: "Acme Corp",
    phone: "555-0100",
  },
  {
    id: "2",
    name: "Jane Smith",
    email: "jane@techco.com",
    company: "TechCo",
    phone: "555-0101",
  },
  {
    id: "3",
    name: "Bob Johnson",
    email: "bob@startup.io",
    company: "StartUp Inc",
    phone: "555-0102",
  },
  {
    id: "4",
    name: "Alice Williams",
    email: "alice@designco.com",
    company: "DesignCo",
    phone: "555-0103",
  },
  {
    id: "5",
    name: "Charlie Brown",
    email: "charlie@consulting.com",
    company: "Consulting LLC",
    phone: "555-0104",
  },
  {
    id: "6",
    name: "Diana Prince",
    email: "diana@enterprise.com",
    company: "Enterprise Inc",
    phone: "555-0105",
  },
  {
    id: "7",
    name: "Ethan Hunt",
    email: "ethan@mission.io",
    company: "Mission Impossible",
    phone: "555-0106",
  },
  {
    id: "8",
    name: "Fiona Green",
    email: "fiona@greentech.com",
    company: "GreenTech",
    phone: "555-0107",
  },
  {
    id: "9",
    name: "George Miller",
    email: "george@media.com",
    company: "Media Corp",
    phone: "555-0108",
  },
  {
    id: "10",
    name: "Hannah Lee",
    email: "hannah@innovation.io",
    company: "Innovation Labs",
    phone: "555-0109",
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

const sortHeader = () =>
  h(DataTableColumnHeader, () => [
    h(DataTableColumnTitle),
    h(DataTableColumnSortMenu),
  ])

const columns: DataTableColumns<Customer> = [
  { accessorKey: "name", header: sortHeader },
  { accessorKey: "email", header: sortHeader },
  { accessorKey: "company", header: sortHeader },
  { accessorKey: "phone", header: sortHeader },
  {
    id: "actions",
    header: () => h("div", { class: "text-right" }, "Actions"),
    cell: ({ row }) =>
      h("div", { class: "flex justify-end" }, [
        h(
          Button,
          {
            variant: "ghost",
            size: "sm",
            "aria-label": `View ${row.original.name}`,
            onClick: () => (panel.value = row.original),
          },
          () => [h(Eye, { class: "mr-2 h-4 w-4" }), "View"],
        ),
      ]),
  },
]
</script>

<template>
  <DataTableRoot
    v-model:column-filters="columnFilters"
    :data="data"
    :columns="columns"
    :config="{ initialPageSize: 5 }"
  >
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
            <Badge class="mt-2 w-fit">Customer ID: {{ customer.id }}</Badge>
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
          </dl>
        </DataTableAsideContent>
      </DataTableAside>
    </div>
    <DataTablePagination :page-size-options="[5, 10, 20]" />
  </DataTableRoot>
</template>
