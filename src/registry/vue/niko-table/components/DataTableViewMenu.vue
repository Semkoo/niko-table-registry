<script setup lang="ts">
/**
 * A menu to show and hide columns.
 *
 * @example
 * <DataTableViewMenu>
 *   <template #trigger><Button type="button" size="icon">…</Button></template>
 * </DataTableViewMenu>
 */
import type { HTMLAttributes } from "vue"
import TableViewMenu from "../filters/TableViewMenu.vue"
import { useDataTable } from "../lib/use-data-table"
import type { TableViewMenuEmits, TableViewMenuProps } from "../types"

const props = defineProps<
  TableViewMenuProps & { class?: HTMLAttributes["class"] }
>()
const emit = defineEmits<TableViewMenuEmits>()
const { table } = useDataTable()
</script>

<template>
  <TableViewMenu
    v-bind="props"
    :table="table"
    @column-visibility-change="
      (id, isVisible) => emit('columnVisibilityChange', id, isVisible)
    "
  >
    <template v-if="$slots.trigger" #trigger><slot name="trigger" /></template>
  </TableViewMenu>
</template>
