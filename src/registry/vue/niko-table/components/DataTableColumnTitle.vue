<script setup lang="ts">
/** The title of the column this header is for. */
import type { HTMLAttributes } from "vue"
import TableColumnTitle from "../filters/TableColumnTitle.vue"
import { useColumnHeader } from "../lib/use-column-header"

const props = defineProps<{ class?: HTMLAttributes["class"]; title?: string }>()
const header = useColumnHeader()
</script>

<template>
  <TableColumnTitle v-bind="props" :column="header.column">
    <template v-if="$slots.default" #default><slot /></template>
  </TableColumnTitle>
</template>
