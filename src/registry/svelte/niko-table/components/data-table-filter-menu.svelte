<script lang="ts" generics="TData extends RowData">
  /**
   * A toolbar menu of filter rules, joined by "and" and "or".
   *
   * @example
   * <DataTableFilterMenu mergeStrategy="augment" />
   */
  import type { ClassValue } from "svelte/elements"
  import type { RowData } from "@tanstack/svelte-table"
  import TableFilterMenu from "../filters/table-filter-menu.svelte"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"
  import type { RuleEditorProps } from "../types.js"

  let {
    filters = $bindable(),
    ...props
  }: RuleEditorProps<TData> & { class?: ClassValue } = $props()

  const { table } = useDataTable<TData>()
</script>

<TableFilterMenu {...props} bind:filters {table} />
