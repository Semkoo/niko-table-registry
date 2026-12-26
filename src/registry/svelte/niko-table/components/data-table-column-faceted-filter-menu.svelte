<script lang="ts">
  /** A funnel button in the header, with the column's values to pick. */
  import TableColumnFacetedFilterMenu from "../filters/table-column-faceted-filter-menu.svelte"
  import { useColumnHeader } from "../hooks/use-column-header.svelte.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"
  import type { FacetedFilterProps } from "../types.js"

  let props: FacetedFilterProps = $props()

  const header = useColumnHeader()
  const { table } = useDataTable()
</script>

<TableColumnFacetedFilterMenu {...props} column={header.column} {table} />
