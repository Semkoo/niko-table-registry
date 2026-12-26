<script setup lang="ts">
/** A button in the header that pins its column. */
import type { HTMLAttributes } from "vue"
import TableColumnPinMenu from "../filters/TableColumnPinMenu.vue"
import { useColumnHeader } from "../lib/use-column-header"

const props = defineProps<{ class?: HTMLAttributes["class"] }>()
const header = useColumnHeader()
</script>

<template>
  <TableColumnPinMenu v-bind="props" :column="header.column" />
</template>
