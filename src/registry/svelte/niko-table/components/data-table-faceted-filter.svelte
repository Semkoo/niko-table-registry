<script lang="ts">
  /**
   * Filters a column by picking from its values. The options and their counts
   * come from the rows, unless you pass `options`.
   *
   * @example
   * <DataTableFacetedFilter accessorKey="category" />
   * <DataTableFacetedFilter accessorKey="brand" title="Brand" multiple />
   */
  import TableFacetedFilter from "../filters/table-faceted-filter.svelte"
  import { useTableColumn } from "../hooks/use-table-column.svelte.js"
  import type { FacetedFilterProps, TriggerSnippet } from "../types.js"

  let {
    accessorKey,
    ...props
  }: FacetedFilterProps & {
    /** The column to filter: its `accessorKey` or `id`. */
    accessorKey: string
    trigger?: TriggerSnippet
  } = $props()

  const found = useTableColumn(() => accessorKey)
</script>

{#if found.column}
  <TableFacetedFilter {...props} column={found.column} table={found.table} />
{/if}
