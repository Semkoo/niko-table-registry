<script setup lang="ts">
/**
 * Niko Table as the Performance page's benchmark runs it: a virtualized table
 * with search, a faceted filter, sorting and row selection.
 */
import { shallowRef } from "vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnSortMenu from "@/components/niko-table/components/DataTableColumnSortMenu.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import DataTableVirtualizedBody from "@/components/niko-table/core/DataTableVirtualizedBody.vue"
import type { DataTableColumns } from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import BenchmarkTarget from "./BenchmarkTarget.vue"
import BenchmarkToolbar from "./BenchmarkToolbar.vue"
import {
  COLUMNS,
  FIRST_ROWS,
  makeTableRows,
  ROW_HEIGHT,
  textOf,
  variantOf,
  type Person,
} from "./rows"

const columns: DataTableColumns<Person> = [
  {
    id: "select",
    size: 44,
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
  },
  ...COLUMNS.map(({ id, label, size, type }) => ({
    accessorKey: id,
    size,
    meta: { label, variant: variantOf(type) },
  })),
]
const rows = shallowRef(makeTableRows(FIRST_ROWS))
const commands = {
  rows: (count: unknown) => (rows.value = makeTableRows(Number(count))),
}
</script>

<template>
  <DataTableRoot :data="rows" :columns="columns" :get-row-id="row => row.id">
    <template #header>
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
      </DataTableColumnHeader>
    </template>
    <template #select-header="{ table }">
      <Checkbox
        :model-value="table.getIsAllRowsSelected()"
        aria-label="Select all rows"
        @update:model-value="table.toggleAllRowsSelected($event === true)"
      />
    </template>
    <template #select-cell="{ row }">
      <Checkbox
        :model-value="row.getIsSelected()"
        aria-label="Select row"
        @update:model-value="row.toggleSelected($event === true)"
      />
    </template>
    <template
      v-for="column in COLUMNS"
      :key="column.id"
      #[`${column.id}-cell`]="{ row }"
    >
      <Badge v-if="column.id === 'status'" variant="outline">{{
        row.original.status
      }}</Badge>
      <template v-else>{{ textOf(column, row.original) }}</template>
    </template>

    <BenchmarkTarget :commands="commands" />
    <BenchmarkToolbar />
    <DataTable :height="420">
      <DataTableHeader />
      <DataTableVirtualizedBody :estimate-size="ROW_HEIGHT" fixed-row-height />
    </DataTable>
  </DataTableRoot>
</template>
