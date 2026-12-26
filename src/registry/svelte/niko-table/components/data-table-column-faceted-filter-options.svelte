<script lang="ts">
  /** The column's values to pick, for `DataTableColumnActions`. */
  import TableColumnFacetedFilterOptions from "../filters/table-column-faceted-filter-options.svelte"
  import { useColumnHeader } from "../hooks/use-column-header.svelte.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"
  import type { FacetedFilterProps } from "../types.js"

  let props: FacetedFilterProps & { withSeparator?: boolean } = $props()

  const header = useColumnHeader()
  const { table } = useDataTable()
</script>

<TableColumnFacetedFilterOptions {...props} column={header.column} {table} />
