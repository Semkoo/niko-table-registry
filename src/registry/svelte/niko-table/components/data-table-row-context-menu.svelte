<script lang="ts">
  /**
   * A right-click menu for one record outside a table, such as a card. Nest
   * shadcn-svelte's own trigger and content. In a table, nest one
   * `DataTableRowContextMenuSlot` in the body.
   *
   * @example
   * <DataTableRowContextMenu row={player}>
   *   <ContextMenuTrigger><PlayerCard /></ContextMenuTrigger>
   *   <ContextMenuContent>{@render rowMenu()}</ContextMenuContent>
   * </DataTableRowContextMenu>
   */
  import type { Snippet } from "svelte"
  import { ContextMenu } from "#lib/components/ui/context-menu/index.js"
  import DataTableRowMenuScope from "./data-table-row-menu-scope.svelte"

  let {
    row,
    children,
  }: {
    /** What the menu inside reads with `useDataTableRow()`. */
    row: unknown
    children?: Snippet
  } = $props()
</script>

<ContextMenu>
  <DataTableRowMenuScope {row} surface="context">
    {@render children?.()}
  </DataTableRowMenuScope>
</ContextMenu>
