<script lang="ts">
  /**
   * Filters a column of numbers by a range. The ends come from the column's
   * `meta.range` or its rows, unless you set them.
   *
   * @example
   * <DataTableSliderFilter accessorKey="price" />
   * <DataTableSliderFilter accessorKey="rating" min={1} max={5} step={0.5} />
   */
  import TableSliderFilter from "../filters/table-slider-filter.svelte"
  import { useTableColumn } from "../hooks/use-table-column.svelte.js"
  import type { SliderFilterProps, TriggerSnippet } from "../types.js"

  let {
    accessorKey,
    ...props
  }: SliderFilterProps & {
    /** The column to filter: its `accessorKey` or `id`. */
    accessorKey: string
    trigger?: TriggerSnippet
  } = $props()

  const found = useTableColumn(() => accessorKey)
</script>

{#if found.column}
  <TableSliderFilter {...props} column={found.column} />
{/if}
