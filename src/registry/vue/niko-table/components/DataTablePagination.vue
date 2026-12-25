<script setup lang="ts">
/** Page size, page number and next/previous. Turns pagination on. */
import { useDataTable } from "../lib/use-data-table"
import TablePagination from "../filters/TablePagination.vue"
import type { TablePaginationEmits, TablePaginationProps } from "../types"

defineOptions({ tableFeatures: { enablePagination: true } })

// `undefined`, not `false`, when left out: the root and the piece decide then.
const props = withDefaults(defineProps<TablePaginationProps>(), {
  isLoading: undefined,
  pageSizeOptions: undefined,
})

const emit = defineEmits<TablePaginationEmits>()

const { table, isLoading: rootIsLoading } = useDataTable()
</script>

<template>
  <TablePagination
    v-bind="props"
    :table="table"
    :is-loading="isLoading ?? rootIsLoading"
    @page-size-change="(size, index) => emit('pageSizeChange', size, index)"
    @page-change="emit('pageChange', $event)"
    @next-page="emit('nextPage', $event)"
    @previous-page="emit('previousPage', $event)"
    @pagination-ready="emit('paginationReady')"
  />
</template>
