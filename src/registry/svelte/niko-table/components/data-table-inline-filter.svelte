<script lang="ts" generics="TData extends RowData">
  /**
   * The filter rules as chips in the toolbar. The children are the right end.
   *
   * @example
   * <DataTableInlineFilter><DataTableViewMenu /></DataTableInlineFilter>
   */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import type { RowData } from "@tanstack/svelte-table"
  import TableInlineFilter from "../filters/table-inline-filter.svelte"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"
  import type { RuleEditorProps } from "../types.js"

  let {
    filters = $bindable(),
    ...props
  }: RuleEditorProps<TData> & {
    class?: ClassValue
    children?: Snippet
  } = $props()

  const { table } = useDataTable<TData>()
</script>

<TableInlineFilter {...props} bind:filters {table} />
