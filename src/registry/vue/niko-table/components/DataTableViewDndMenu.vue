<script setup lang="ts">
/**
 * `DataTableViewMenu` with a grip on each column, to put the columns in another
 * order. The order is the root's `v-model:column-order`.
 *
 * @example
 * <DataTableViewDndMenu @reset="columnOrder = []" />
 */
import type { HTMLAttributes } from "vue"
import TableViewDndMenu from "../filters/TableViewDndMenu.vue"
import { useDataTable } from "../lib/use-data-table"
import type { TableViewMenuEmits, TableViewMenuProps } from "../types"

const props = defineProps<
  TableViewMenuProps & { class?: HTMLAttributes["class"] }
>()
const emit = defineEmits<TableViewMenuEmits>()
const { table } = useDataTable()
</script>

<template>
  <TableViewDndMenu
    v-bind="props"
    :table="table"
    @column-visibility-change="
      (id, isVisible) => emit('columnVisibilityChange', id, isVisible)
    "
  >
    <template v-if="$slots.trigger" #trigger><slot name="trigger" /></template>
  </TableViewDndMenu>
</template>
