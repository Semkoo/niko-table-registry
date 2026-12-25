<script setup lang="ts">
/** The state card of the other grid demos, with the state of the table too. */
import { computed } from "vue"
import type { DataGridState } from "@/components/niko-table/grid/lib/use-data-grid"
import type { GridRow } from "@/components/niko-table/grid/types/grid-cell"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import GridStateCard from "../grid-basic-state/GridStateCard.vue"

defineProps<{ grid: DataGridState<GridRow>; columnCount: number }>()
defineEmits<{ reset: [] }>()

const { table } = useDataTable()
const state = computed(() => {
  const { atoms } = table
  const visibility = atoms.columnVisibility.get()
  const { start = [], end = [] } = atoms.columnPinning.get()
  return {
    "Search Query": atoms.globalFilter.get(),
    "Selected Rows": Object.keys(atoms.rowSelection.get()),
    "Active Filters": atoms.columnFilters.get(),
    Sorting: atoms.sorting
      .get()
      .map(({ id, desc }) => `${id} ${desc ? "desc" : "asc"}`)
      .join(", "),
    "Hidden Columns": Object.keys(visibility).filter(id => !visibility[id]),
    "Pinned Columns": `${start.length} Left, ${end.length} Right`,
  }
})
</script>

<template>
  <GridStateCard
    :grid="grid"
    :more="{ ...state, 'Dynamic Columns': columnCount }"
    @reset="$emit('reset')"
  />
</template>
