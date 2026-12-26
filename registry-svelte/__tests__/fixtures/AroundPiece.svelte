<script lang="ts">
  /** The part of `Around.svelte` that reads the table. */
  import type { Component } from "svelte"
  import DataTableColumnHeaderRoot from "#lib/components/niko-table/components/data-table-column-header-root.svelte"
  import TableFilterPrompt from "#lib/components/niko-table/filters/table-filter-prompt.svelte"
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import { setEmptyState } from "#lib/components/niko-table/hooks/use-empty-state.svelte.js"
  import { provideRuleEditor } from "#lib/components/niko-table/hooks/use-rule-editor.svelte.js"
  import type { Person } from "../helpers"

  let {
    Piece,
    given,
  }: {
    Piece: Component<Record<string, unknown>>
    given: Record<string, unknown>
  } = $props()

  const { table } = useDataTable<Person>()
  const column = table.getColumn("name")
  provideRuleEditor<Person>(() => ({ table }), {
    onFilters: () => {},
    addButton: () => null,
  })
  setEmptyState({
    get isFiltered() {
      return !!given.isFiltered
    },
  })
</script>

<TableFilterPrompt
  {table}
  models={[
    {
      name: "One",
      availability: async () => "downloadable",
      generate: async () => "",
    },
  ]}
>
  {#if column}
    <DataTableColumnHeaderRoot {column}>
      <Piece {table} {column} accessorKey="name" title="Name" {...given} />
    </DataTableColumnHeaderRoot>
  {/if}
</TableFilterPrompt>
