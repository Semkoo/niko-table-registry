<script setup lang="ts">
/** A button in the header that hides its column. */
import type { HTMLAttributes } from "vue"
import TableColumnHideMenu from "../filters/TableColumnHideMenu.vue"
import { useColumnHeader } from "../lib/use-column-header"

const props = defineProps<{ class?: HTMLAttributes["class"] }>()
const header = useColumnHeader()
</script>

<template>
  <TableColumnHideMenu v-bind="props" :column="header.column" />
</template>
