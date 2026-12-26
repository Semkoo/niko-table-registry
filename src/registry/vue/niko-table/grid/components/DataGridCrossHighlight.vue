<script setup lang="ts">
/**
 * Highlights the headers of the selected columns, and marks the selected rows
 * with `data-active-row` for your own row numbers:
 * `group-data-[active-row=true]:font-semibold`. Put it inside `DataGrid`; it
 * draws nothing itself.
 */
import { onScopeDispose, watchEffect } from "vue"
import { useDataTable } from "../../lib/use-data-table"
import { useDataGridContext } from "../lib/use-data-grid-context"

const { selectionBounds, columnIds } = useDataGridContext()
const { activeCell } = useDataTable()

watchEffect(() => {
  const bounds = selectionBounds.value
  activeCell.value = bounds && {
    columnIds: new Set(
      columnIds.value.slice(bounds.minColIndex, bounds.maxColIndex + 1),
    ),
    rowRange: { min: bounds.minRow, max: bounds.maxRow },
  }
})
onScopeDispose(() => {
  activeCell.value = null
})
</script>

<template>
  <!-- Not an empty template: the server and the browser disagree on one. -->
  <template v-if="false" />
</template>
