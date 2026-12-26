<script lang="ts" generics="TData extends RowData">
  /**
   * Turns grouping on, and gives each group a row of its own. Nest it in a
   * body; it draws nothing itself.
   *
   * What you nest in it draws the row's cells. It gets the group, which a
   * component inside can also read with `useDataTableGroupRow()`. Without it: an
   * open button, the value, how many rows, and each column's aggregated cell.
   *
   * @example
   * <DataTableBody>
   *   <DataTableGroupedRows>
   *     {#snippet children({ groupLabel, count })}
   *       <TableCell colspan={4}>{groupLabel}: {count}</TableCell>
   *     {/snippet}
   *   </DataTableGroupedRows>
   * </DataTableBody>
   */
  import type { Snippet } from "svelte"
  import type { RowData } from "@tanstack/svelte-table"
  import type { DataTableGroupRow } from "../hooks/grouped-rows.svelte.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"
  import { useTableFeature } from "../hooks/use-table-feature.svelte.js"
  import type { DataTableRow } from "../types.js"

  let {
    enabledFor,
    children,
  }: {
    /** `false` gives that group the built-in row. */
    enabledFor?: (row: DataTableRow<TData>) => boolean
    children?: Snippet<[DataTableGroupRow<TData>]>
  } = $props()

  useTableFeature({ enableGrouping: true, enableExpanding: true })

  // The table holds it and not the body: on the server the rows are drawn
  // before this is set up, and only the table knows it from the first pass.
  const context = useDataTable<TData>()
  const setup = {
    get enabledFor() {
      return enabledFor
    },
    get children() {
      return children
    },
  }
  context.groupedRows = setup
  $effect(() => () => {
    if (context.groupedRows === setup) context.groupedRows = undefined
  })
</script>
