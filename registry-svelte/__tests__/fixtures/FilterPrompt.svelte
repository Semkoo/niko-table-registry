<script lang="ts" module>
  import type { RowData } from "@tanstack/svelte-table"
  import type { FilterPromptModel } from "#lib/components/niko-table/lib/filter-prompt-models.js"
  import type {
    DataTableColumns,
    DataTableInstance,
    ExtendedColumnFilter,
    GlobalFilter,
  } from "#lib/components/niko-table/types.js"

  export interface PromptPiecesProps<TData extends RowData> {
    models: FilterPromptModel[]
    /** The page's own filters. */
    mine?: { value: ExtendedColumnFilter<TData>[] | undefined }
    /** Holds the filters itself, and gives them to the table, as the docs show. */
    onWrite?: () => void
    onTable?: (table: DataTableInstance<TData>) => void
  }
</script>

<script lang="ts" generics="TData extends RowData & { name: string }">
  /** The filter prompt with all its pieces, over a table. */
  import type { ColumnFiltersState } from "@tanstack/svelte-table"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import PromptPieces from "./PromptPieces.svelte"

  let {
    data,
    columns,
    held,
    search,
    onSubmit,
    isShown = true,
    ...pieces
  }: PromptPiecesProps<TData> & {
    data: TData[]
    columns: DataTableColumns<TData>
    /** The page has the column filters, and takes a new value or not. */
    held?: {
      get: () => ColumnFiltersState | undefined
      set: (value: ColumnFiltersState | undefined) => void
    }
    /** The same for the global filter. */
    search?: { get: () => unknown; set: (value: unknown) => void }
    onSubmit?: (event: SubmitEvent) => void
    isShown?: boolean
  } = $props()
</script>

{#snippet table()}
  <DataTableRoot
    {data}
    {columns}
    bind:columnFilters={() => held?.get(), value => held?.set(value)}
    bind:globalFilter={
      () => search?.get() as GlobalFilter, value => search?.set(value)
    }
  >
    {#if isShown}<PromptPieces {...pieces} />{/if}
  </DataTableRoot>
{/snippet}

{#if onSubmit}
  <form onsubmit={onSubmit}>{@render table()}</form>
{:else}
  {@render table()}
{/if}
<button type="button">elsewhere</button>
