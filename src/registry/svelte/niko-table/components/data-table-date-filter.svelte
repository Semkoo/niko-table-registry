<script lang="ts">
  /**
   * Filters a column of dates by a day, or with `multiple` by a first and a
   * last day.
   *
   * @example
   * <DataTableDateFilter accessorKey="releaseDate" multiple />
   */
  import TableDateFilter from "../filters/table-date-filter.svelte"
  import { useTableColumn } from "../hooks/use-table-column.svelte.js"
  import type { DateFilterProps, Option, TriggerSnippet } from "../types.js"

  let {
    accessorKey,
    ...props
  }: DateFilterProps & {
    /** The column to filter: its `accessorKey` or `id`. */
    accessorKey: string
    /** Extra choices beside the calendar. `"empty"` finds rows with no date. */
    options?: Option[]
    trigger?: TriggerSnippet
  } = $props()

  const found = useTableColumn(() => accessorKey)
</script>

{#if found.column}
  <TableDateFilter {...props} column={found.column} />
{/if}
