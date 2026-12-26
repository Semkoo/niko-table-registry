<script lang="ts">
  /**
   * Resets the search, the filters and the sort. Hidden when there is nothing
   * to reset.
   *
   * @example
   * <DataTableClearFilter enableResetSorting={false}>Clear all</DataTableClearFilter>
   */
  import type { ClassValue } from "svelte/elements"
  import TableClearFilter from "../filters/table-clear-filter.svelte"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"
  import type { TableClearFilterProps } from "../types.js"

  let props: TableClearFilterProps & { class?: ClassValue } = $props()

  const { table } = useDataTable()
</script>

<TableClearFilter {...props} {table} />
