<script setup lang="ts">
import { onMounted, ref } from "vue"
import { SearchX, UserSearch } from "@lucide/vue"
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
import DataTableSkeleton from "@/components/niko-table/core/DataTableSkeleton.vue"
import type { DataTableColumns } from "@/components/niko-table/types"
import { Button } from "@/components/ui/button"
import TableStateCard from "./shared/TableStateCard.vue"

type Customer = {
  id: string
  name: string
  email: string
  company: string
  phone: string
}

const columns: DataTableColumns<Customer> = [
  { accessorKey: "name" },
  { accessorKey: "email" },
  { accessorKey: "company" },
  { accessorKey: "phone" },
]

const mockData: Customer[] = [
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

const data = ref<Customer[]>([])
const isLoading = ref(true)

// Stands in for a request to your server.
async function load(delay = 1500) {
  isLoading.value = true
  await new Promise(resolve => setTimeout(resolve, delay))
  data.value = mockData
  isLoading.value = false
}
onMounted(load)
</script>

<template>
  <div class="w-full space-y-4">
    <div class="flex items-center justify-between">
      <div class="text-sm text-muted-foreground">
        {{ isLoading ? "Loading data..." : `Showing ${data.length} customers` }}
      </div>
      <Button :disabled="isLoading" size="sm" @click="load(1000)">
        {{ isLoading ? "Loading..." : "Refresh Data" }}
      </Button>
    </div>

    <DataTableRoot
      :data="data"
      :columns="columns"
      :config="{ initialPageSize: 5 }"
      :is-loading="isLoading"
    >
      <template #header>
        <DataTableColumnHeader>
          <DataTableColumnTitle />
          <DataTableColumnSortMenu />
        </DataTableColumnHeader>
      </template>
      <DataTableToolbarSection class="justify-between">
        <DataTableSearchFilter placeholder="Search anything..." />
        <DataTableViewMenu />
      </DataTableToolbarSection>
      <DataTable>
        <DataTableHeader />
        <DataTableBody>
          <DataTableSkeleton :rows="5" />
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
      <DataTablePagination :page-size-options="[5, 10, 20]" />
      <TableStateCard />
    </DataTableRoot>
  </div>
</template>
