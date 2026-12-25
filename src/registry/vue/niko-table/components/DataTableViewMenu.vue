<script setup lang="ts">
/**
 * A menu to show and hide columns.
 *
 * @example
 * <DataTableViewMenu>
 *   <template #trigger><Button size="icon">…</Button></template>
 * </DataTableViewMenu>
 */
import type { HTMLAttributes } from "vue"
import TableViewMenu from "../filters/TableViewMenu.vue"
import { useDataTable } from "../lib/use-data-table"
import type { TableViewMenuProps } from "../types"

const props = defineProps<
  TableViewMenuProps & { class?: HTMLAttributes["class"] }
>()
const { table } = useDataTable()
</script>

<template>
  <TableViewMenu v-bind="props" :table="table">
    <template v-if="$slots.trigger" #trigger><slot name="trigger" /></template>
  </TableViewMenu>
</template>
