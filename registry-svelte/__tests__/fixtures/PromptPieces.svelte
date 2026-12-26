<script lang="ts" generics="TData extends RowData & { name: string }">
  import type { RowData } from "@tanstack/svelte-table"
  import DataTableFilterPrompt from "#lib/components/niko-table/components/data-table-filter-prompt.svelte"
  import TableFilterPromptInput from "#lib/components/niko-table/filters/table-filter-prompt-input.svelte"
  import TableFilterPromptSetup from "#lib/components/niko-table/filters/table-filter-prompt-setup.svelte"
  import TableFilterPromptStatus from "#lib/components/niko-table/filters/table-filter-prompt-status.svelte"
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import {
    filtersFromTable,
    setTableFilters,
  } from "#lib/components/niko-table/hooks/use-filter-rules.svelte.js"
  import type { PromptPiecesProps } from "./FilterPrompt.svelte"

  let { models, mine, onWrite, onTable }: PromptPiecesProps<TData> = $props()

  const { table } = useDataTable<TData>()
  // svelte-ignore state_referenced_locally
  onTable?.(table)
</script>

{#snippet pieces()}
  <TableFilterPromptInput />
  <TableFilterPromptSetup>own model hint</TableFilterPromptSetup>
  <TableFilterPromptStatus />
{/snippet}

{#if onWrite}
  <DataTableFilterPrompt
    {models}
    bind:filters={
      () => filtersFromTable(table),
      next => {
        onWrite()
        if (next) setTableFilters(table, next)
      }
    }
  >
    {@render pieces()}
  </DataTableFilterPrompt>
{:else if mine}
  <DataTableFilterPrompt {models} bind:filters={mine.value}>
    {@render pieces()}
  </DataTableFilterPrompt>
{:else}
  <DataTableFilterPrompt {models}>{@render pieces()}</DataTableFilterPrompt>
{/if}
<div data-testid="rows">
  {table
    .getFilteredRowModel()
    .rows.map(row => row.original.name)
    .join()}
</div>
