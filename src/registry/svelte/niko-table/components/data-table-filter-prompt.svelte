<script lang="ts" generics="TData extends RowData">
  /**
   * Lets users describe filters in their own words. Nest the pieces from
   * `filters/table-filter-prompt*.svelte`.
   *
   * @example
   * const models = [builtInModel(), webLlmModel()]
   *
   * <DataTableFilterPrompt {models}>
   *   <TableFilterPromptInput />
   *   <TableFilterPromptSetup />
   *   <TableFilterPromptStatus />
   * </DataTableFilterPrompt>
   */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import type { RowData } from "@tanstack/svelte-table"
  import TableFilterPrompt from "../filters/table-filter-prompt.svelte"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"
  import type { TableFilterPromptProps } from "../hooks/use-filter-prompt.svelte.js"

  let {
    filters = $bindable(),
    ...props
  }: TableFilterPromptProps<TData> & {
    class?: ClassValue
    children?: Snippet
  } = $props()

  const { table } = useDataTable<TData>()
</script>

<TableFilterPrompt {...props} bind:filters {table} />
