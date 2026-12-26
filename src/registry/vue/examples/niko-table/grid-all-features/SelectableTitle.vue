<script setup lang="ts">
/** A header title that selects the cells of its column. */
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import { useDataGridContext } from "@/components/niko-table/grid/lib/use-data-grid-context"
import { useColumnHeader } from "@/components/niko-table/lib/use-column-header"

const header = useColumnHeader()
const { selectColumn } = useDataGridContext()
</script>

<template>
  <button
    type="button"
    title="Select column"
    class="-mx-1 block max-w-full min-w-0 cursor-pointer rounded px-1 text-left transition-colors hover:bg-muted"
    @click="selectColumn(header.column.id)"
  >
    <DataTableColumnTitle />
  </button>
</template>
