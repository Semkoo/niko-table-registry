<script setup lang="ts">
/** Sort choices, for `DataTableColumnActions`. */
import type { SortIconVariant } from "../config/data-table"
import TableColumnSortOptions from "../filters/TableColumnSortOptions.vue"
import { useColumnHeader } from "../lib/use-column-header"
import { useDataTable } from "../lib/use-data-table"

defineOptions({ tableFeatures: { enableSorting: true } })

const props = withDefaults(
  defineProps<{ variant?: SortIconVariant; withSeparator?: boolean }>(),
  { variant: undefined, withSeparator: true },
)
const header = useColumnHeader()
const { table } = useDataTable()
</script>

<template>
  <TableColumnSortOptions
    v-bind="props"
    :column="header.column"
    :table="table"
  />
</template>
