<script lang="ts">
  /**
   * Tells the `RowMenu*` pieces inside it which row they are for and which kind
   * of menu they are in. The right-click menu has its own; wrap the items of a
   * "…" menu in this one.
   *
   * @example
   * <DropdownMenuContent>
   *   <DataTableRowMenuScope row={order} surface="dropdown">
   *     {@render rowMenu()}
   *   </DataTableRowMenuScope>
   * </DropdownMenuContent>
   */
  import type { Snippet } from "svelte"
  import { setRowMenu, type RowMenuSurface } from "../hooks/row-menu.svelte.js"

  let {
    row,
    surface,
    children,
  }: {
    /** The row's own data, `row.original`. */
    row: unknown
    surface: RowMenuSurface
    children?: Snippet
  } = $props()

  setRowMenu({
    get row() {
      return row
    },
    get surface() {
      return surface
    },
  })
</script>

{@render children?.()}
