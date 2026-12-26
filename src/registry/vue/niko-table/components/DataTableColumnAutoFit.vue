<script setup lang="ts">
/**
 * Shares the width that is left over between all columns that can be resized,
 * instead of giving it to one. Put it next to `DataTableColumnResize`; it draws
 * nothing itself. It stops once someone resizes a column, and leaves saved
 * widths alone.
 */
import { useColumnAutoFit } from "../lib/use-column-auto-fit"
import { useDataTable } from "../lib/use-data-table"

const { table, scrollContainer } = useDataTable()
useColumnAutoFit(table, scrollContainer)
</script>

<template>
  <!-- Not an empty template: the server and the browser disagree on one. -->
  <template v-if="false" />
</template>
