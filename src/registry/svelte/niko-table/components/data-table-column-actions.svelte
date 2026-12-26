<script lang="ts">
  /**
   * One menu for a column's actions.
   *
   * @example
   * <DataTableColumnActions>
   *   <DataTableColumnSortOptions />
   *   <DataTableColumnHideOptions />
   * </DataTableColumnActions>
   */
  import type { ComponentProps } from "svelte"
  import TableColumnActions from "../filters/table-column-actions.svelte"
  import { useOptionalColumnHeader } from "../hooks/use-column-header.svelte.js"

  let { isActive, ...props }: ComponentProps<typeof TableColumnActions> =
    $props()

  const header = useOptionalColumnHeader()
  // Left out: on while the column is sorted, pinned or filtered.
  const isInUse = $derived(
    isActive ??
      !!(
        header?.column.getIsSorted?.() ||
        header?.column.getIsPinned?.() ||
        header?.column.getIsFiltered?.()
      ),
  )
</script>

<TableColumnActions {...props} isActive={isInUse} />
