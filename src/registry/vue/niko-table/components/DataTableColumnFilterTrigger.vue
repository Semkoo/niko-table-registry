<script setup lang="ts">
/** The funnel button of the column this header is for. */
import type { HTMLAttributes } from "vue"
import TableColumnFilterTrigger from "../filters/TableColumnFilterTrigger.vue"
import { useColumnHeader } from "../lib/use-column-header"

const props = defineProps<{ class?: HTMLAttributes["class"] }>()
const header = useColumnHeader()
</script>

<template>
  <TableColumnFilterTrigger v-bind="props" :column="header.column" />
</template>
