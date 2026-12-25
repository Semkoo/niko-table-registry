<script setup lang="ts">
/**
 * Tells the `RowMenu*` pieces inside it which row they are for and which kind
 * of menu they are in. The right-click menu has its own; wrap the items of a
 * "…" menu in this one.
 *
 * @example
 * <DropdownMenuContent>
 *   <DataTableRowMenuScope :row="order" surface="dropdown">
 *     <OrderRowMenu />
 *   </DataTableRowMenuScope>
 * </DropdownMenuContent>
 */
import { computed, provide } from "vue"
import { rowMenuKey, type RowMenuSurface } from "../lib/row-menu"

const props = defineProps<{
  /** The row's own data, `row.original`. */
  row: unknown
  surface: RowMenuSurface
}>()

provide(rowMenuKey, {
  row: computed(() => props.row),
  surface: computed(() => props.surface),
})
</script>

<template>
  <slot />
</template>
