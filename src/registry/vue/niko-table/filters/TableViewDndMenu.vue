<script setup lang="ts" generic="TData extends RowData">
/**
 * `TableViewMenu` with a grip on each column, to put the columns in another
 * order.
 */
import type { HTMLAttributes } from "vue"
import { GripVertical } from "@lucide/vue"
import type { RowData } from "@tanstack/vue-table"
import { columnTitle } from "../lib/column-title"
import type {
  DataTableColumn,
  DataTableInstance,
  TableViewMenuEmits,
  TableViewMenuProps,
} from "../types"
import TableDndList from "./TableDndList.vue"
import TableDndListHandle from "./TableDndListHandle.vue"
import TableDndListItem from "./TableDndListItem.vue"
import TableViewMenu from "./TableViewMenu.vue"
import TableViewMenuItem from "./TableViewMenuItem.vue"

const props = defineProps<
  TableViewMenuProps & {
    class?: HTMLAttributes["class"]
    table: DataTableInstance<TData>
  }
>()
const emit = defineEmits<TableViewMenuEmits>()

/** The other columns, such as the checkboxes, keep their place. */
function setOrder(listed: DataTableColumn<TData>[]) {
  const ids = listed.map(column => column.id)
  const isListed = new Set(ids)
  let i = 0
  props.table.setColumnOrder(
    props.table
      .getAllLeafColumns()
      .map(({ id }) => (isListed.has(id) ? (ids[i++] ?? id) : id)),
  )
}
</script>

<template>
  <TableViewMenu
    v-bind="props"
    @column-visibility-change="
      (id, isVisible) => emit('columnVisibilityChange', id, isVisible)
    "
  >
    <template v-if="$slots.trigger" #trigger><slot name="trigger" /></template>
    <template #columns="{ columns, isLocked, toggle }">
      <!-- `role`: these are options of the menu's list, not a list in it. -->
      <TableDndList
        :model-value="columns"
        role="presentation"
        @update:model-value="setOrder"
      >
        <!-- The search takes away the option. Its grip goes with it. -->
        <TableDndListItem
          v-for="(column, index) in columns"
          :key="column.id"
          :row-id="column.id"
          :index="index"
          role="presentation"
          class="flex items-center not-has-[[role=option]]:hidden *:[[role=option]]:flex-1"
        >
          <TableDndListHandle
            :aria-label="`Reorder ${columnTitle(column, column.id)}`"
            class="size-7 border-0 bg-transparent text-muted-foreground shadow-none"
          >
            <GripVertical />
          </TableDndListHandle>
          <TableViewMenuItem
            :column="column"
            :is-locked="isLocked(column.id)"
            @toggle="toggle(column.id)"
          />
        </TableDndListItem>
      </TableDndList>
    </template>
  </TableViewMenu>
</template>
