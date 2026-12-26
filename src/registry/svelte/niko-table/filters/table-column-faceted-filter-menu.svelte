<script lang="ts" generics="TData extends RowData, TValue">
  /** A funnel button in a column's header, with the column's values to pick. */
  import type { RowData } from "@tanstack/svelte-table"
  import type {
    DataTableColumn,
    DataTableInstance,
    FacetedFilterProps,
  } from "../types.js"
  import TableColumnFilterTrigger from "./table-column-filter-trigger.svelte"
  import TableFacetedFilter from "./table-faceted-filter.svelte"

  let props: FacetedFilterProps & {
    column: DataTableColumn<TData, TValue>
    table: DataTableInstance<TData>
  } = $props()
</script>

<!-- A server sends a count of 0 for what its other filters rule out. -->
<TableFacetedFilter {...props} hideEmpty={!!props.options}>
  {#snippet trigger({ props: button })}
    <TableColumnFilterTrigger {...button} column={props.column} />
  {/snippet}
</TableFacetedFilter>
