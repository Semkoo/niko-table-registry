<script lang="ts">
  /**
   * The search box. Works on its own; `bind:value` keeps a variable of yours
   * equal to the search.
   *
   * @example
   * <DataTableSearchFilter bind:value={search} placeholder="Search products..." />
   */
  import type { ClassValue } from "svelte/elements"
  import TableSearchFilter from "../filters/table-search-filter.svelte"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"
  import type { TableSearchFilterProps } from "../types.js"

  let {
    value = $bindable(),
    ...props
  }: TableSearchFilterProps & { class?: ClassValue } = $props()

  const { table } = useDataTable()
</script>

<TableSearchFilter {...props} bind:value {table} />
