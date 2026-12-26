<script setup lang="ts">
/**
 * A right-click menu for one record outside a table, such as a card. Nest
 * shadcn-vue's own trigger and content. In a table, nest one
 * `DataTableRowContextMenuSlot` in the body.
 *
 * @example
 * <DataTableRowContextMenu :row="player">
 *   <ContextMenuTrigger as-child><PlayerCard /></ContextMenuTrigger>
 *   <ContextMenuContent><PlayerRowMenu /></ContextMenuContent>
 * </DataTableRowContextMenu>
 */
import { ContextMenu } from "@/components/ui/context-menu"
import DataTableRowMenuScope from "./DataTableRowMenuScope.vue"

defineProps<{
  /** What the menu inside reads with `useDataTableRow()`. */
  row: unknown
}>()
</script>

<template>
  <ContextMenu>
    <DataTableRowMenuScope :row="row" surface="context">
      <slot />
    </DataTableRowMenuScope>
  </ContextMenu>
</template>
