<script setup lang="ts">
import { computed, h, ref } from "vue"
import { SearchX, Trash2, UserSearch } from "@lucide/vue"
import type { RowSelectionState } from "@tanstack/vue-table"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnSortMenu from "@/components/niko-table/components/DataTableColumnSortMenu.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTableEmptyDescription from "@/components/niko-table/components/DataTableEmptyDescription.vue"
import DataTableEmptyFilteredMessage from "@/components/niko-table/components/DataTableEmptyFilteredMessage.vue"
import DataTableEmptyIcon from "@/components/niko-table/components/DataTableEmptyIcon.vue"
import DataTableEmptyMessage from "@/components/niko-table/components/DataTableEmptyMessage.vue"
import DataTableEmptyTitle from "@/components/niko-table/components/DataTableEmptyTitle.vue"
import DataTableExportButton from "@/components/niko-table/components/DataTableExportButton.vue"
import DataTablePagination from "@/components/niko-table/components/DataTablePagination.vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import DataTableSelectionBar from "@/components/niko-table/components/DataTableSelectionBar.vue"
import DataTableToolbarSection from "@/components/niko-table/components/DataTableToolbarSection.vue"
import DataTableViewMenu from "@/components/niko-table/components/DataTableViewMenu.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import { SYSTEM_COLUMN_IDS } from "@/components/niko-table/lib/constants"
import type { DataTableColumns } from "@/components/niko-table/types"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"

type Customer = {
  id: string
  name: string
  email: string
  company: string
  phone: string
}

const sortHeader = () =>
  h(DataTableColumnHeader, () => [
    h(DataTableColumnTitle),
    h(DataTableColumnSortMenu),
  ])

const columns: DataTableColumns<Customer> = [
  {
    id: SYSTEM_COLUMN_IDS.SELECT, // turns row selection on
    size: 40,
    header: ({ table }) =>
      h(Checkbox, {
        modelValue:
          table.getIsAllPageRowsSelected() ||
          (table.getIsSomePageRowsSelected() && "indeterminate"),
        "onUpdate:modelValue": value =>
          table.toggleAllPageRowsSelected(value === true),
        "aria-label": "Select all",
      }),
    cell: ({ row }) =>
      h(Checkbox, {
        modelValue: row.getIsSelected(),
        "onUpdate:modelValue": value => row.toggleSelected(value === true),
        "aria-label": `Select ${row.original.name}`,
      }),
    enableSorting: false,
    enableHiding: false,
  },
  { accessorKey: "name", header: sortHeader },
  { accessorKey: "email", header: sortHeader },
  { accessorKey: "company", header: sortHeader },
  { accessorKey: "phone", header: sortHeader },
]

const data = ref<Customer[]>([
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
])

const rowSelection = ref<RowSelectionState>({})
const selectedCount = computed(() => Object.keys(rowSelection.value).length)

function deleteSelected() {
  data.value = data.value.filter(({ id }) => !rowSelection.value[id])
  rowSelection.value = {}
}
</script>

<template>
  <DataTableRoot
    v-model:row-selection="rowSelection"
    :data="data"
    :columns="columns"
    :config="{ initialPageSize: 5 }"
  >
    <DataTableToolbarSection class="justify-between">
      <DataTableSearchFilter placeholder="Search anything..." />
      <DataTableViewMenu />
    </DataTableToolbarSection>
    <DataTableSelectionBar
      :selected-count="selectedCount"
      @clear="rowSelection = {}"
    >
      <DataTableExportButton filename="selected-customers" only-selected>
        Export Selected
      </DataTableExportButton>
      <Button size="sm" variant="destructive" @click="deleteSelected">
        <Trash2 class="mr-2 h-4 w-4" />
        Delete Selected
      </Button>
    </DataTableSelectionBar>
    <DataTable>
      <DataTableHeader />
      <DataTableBody>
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
    <DataTablePagination :page-size-options="[5, 10, 20]" />
  </DataTableRoot>
</template>
