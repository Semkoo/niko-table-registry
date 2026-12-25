<script setup lang="ts">
/** A button in the header that groups the rows by its column. */
import type { HTMLAttributes } from "vue"
import TableColumnGroupMenu from "../filters/TableColumnGroupMenu.vue"
import { useColumnHeader } from "../lib/use-column-header"
import { useTableFeature } from "../lib/use-table-feature"

defineOptions({
  tableFeatures: { enableGrouping: true, enableExpanding: true },
})

const props = defineProps<{ class?: HTMLAttributes["class"] }>()
useTableFeature()
const header = useColumnHeader()
</script>

<template>
  <TableColumnGroupMenu v-bind="props" :column="header.column" />
</template>
