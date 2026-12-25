<script setup lang="ts">
/**
 * Lets people resize the columns: a grip on each header's edge. Put it anywhere
 * in `DataTableRoot`; it draws nothing itself. A column opts out with
 * `enableResizing: false`.
 *
 * One column takes the width the others leave: the first that can, or the one
 * with `meta: { flex: true }`.
 *
 * @example
 * <DataTableRoot :data="data" :columns="columns">
 *   <DataTableColumnResize />
 *   <DataTable><DataTableHeader /><DataTableBody /></DataTable>
 * </DataTableRoot>
 */
import { useTableFeature } from "../lib/use-table-feature"

defineOptions({ tableFeatures: { enableColumnResizing: true } })
useTableFeature()
</script>

<template>
  <!-- Not an empty template: the server and the browser disagree on one. -->
  <template v-if="false" />
</template>
