<script setup lang="ts">
/** Tells the header pieces inside it which column they are for. */
import { provide } from "vue"
import type { RowData } from "@tanstack/vue-table"
import { columnHeaderKey } from "../composables/use-column-header"
import type { DataTableColumn } from "../types"

const props = defineProps<{ column: DataTableColumn<RowData> }>()

provide(columnHeaderKey, {
  get column() {
    return props.column
  },
})
</script>

<template>
  <slot />
</template>
