<script lang="ts">
  /**
   * A toolbar menu to sort by several columns and set which one comes first.
   *
   * @example
   * <DataTableSortMenu class="ml-auto" />
   */
  import type { ClassValue } from "svelte/elements"
  import type { ColumnSort } from "@tanstack/svelte-table"
  import TableSortMenu from "../filters/table-sort-menu.svelte"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"

  let props: {
    class?: ClassValue
    /** A change made in this menu. */
    onSortingChange?: (sorting: ColumnSort[]) => void
  } = $props()

  const { table } = useDataTable()
</script>

<TableSortMenu {...props} {table} />
