<script lang="ts" module>
  export type Row = {
    name: string
    city: string
    size: string
    age: number
    active: boolean
    day: number
    home?: { city: string }
  }
</script>

<script lang="ts">
  /** The filter menu or the inline filter, over a table with a header filter. */
  import type { ComponentProps } from "svelte"
  import DataTableColumnFacetedFilterMenu from "#lib/components/niko-table/components/DataTableColumnFacetedFilterMenu.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/DataTableColumnHeader.svelte"
  import DataTableFilterMenu from "#lib/components/niko-table/components/DataTableFilterMenu.svelte"
  import DataTableInlineFilter from "#lib/components/niko-table/components/DataTableInlineFilter.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import type {
    DataTableInstance,
    ExtendedColumnFilter,
    RuleEditorProps,
  } from "#lib/components/niko-table/types.js"
  import Grab from "./Grab.svelte"

  let {
    root,
    piece,
    editor = {},
    filters = $bindable(),
    isShown = true,
    onTable,
  }: {
    root: ComponentProps<typeof DataTableRoot<Row>>
    piece: "menu" | "inline"
    editor?: Omit<RuleEditorProps<Row>, "filters"> & { class?: string }
    filters?: ExtendedColumnFilter<Row>[]
    isShown?: boolean
    onTable?: (table: DataTableInstance<Row>) => void
  } = $props()
</script>

<DataTableRoot {...root}>
  {#snippet cityHeader()}
    <DataTableColumnHeader>
      <DataTableColumnFacetedFilterMenu multiple />
    </DataTableColumnHeader>
  {/snippet}
  <Grab {onTable} />
  {#if isShown && piece === "menu"}
    <DataTableFilterMenu {...editor} bind:filters />
  {:else if isShown}
    <DataTableInlineFilter {...editor} bind:filters>
      <button type="button">Mine</button>
    </DataTableInlineFilter>
  {/if}
  <DataTable>
    <DataTableHeader />
    <DataTableBody />
  </DataTable>
</DataTableRoot>
