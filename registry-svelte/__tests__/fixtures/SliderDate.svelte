<script lang="ts" module>
  export type Item = { id: string | number; price?: unknown; day?: unknown }
</script>

<script lang="ts">
  /** Slider and date filters in the toolbar, or in the headers of a table. */
  import type { ComponentProps } from "svelte"
  import DataTableColumnActions from "#lib/components/niko-table/components/DataTableColumnActions.svelte"
  import DataTableColumnDateFilterMenu from "#lib/components/niko-table/components/DataTableColumnDateFilterMenu.svelte"
  import DataTableColumnDateFilterOptions from "#lib/components/niko-table/components/DataTableColumnDateFilterOptions.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/DataTableColumnHeader.svelte"
  import DataTableColumnSliderFilterMenu from "#lib/components/niko-table/components/DataTableColumnSliderFilterMenu.svelte"
  import DataTableColumnSliderFilterOptions from "#lib/components/niko-table/components/DataTableColumnSliderFilterOptions.svelte"
  import DataTableDateFilter from "#lib/components/niko-table/components/DataTableDateFilter.svelte"
  import DataTableSliderFilter from "#lib/components/niko-table/components/DataTableSliderFilter.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import type {
    DataTableColumns,
    DateFilterProps,
    SliderFilterProps,
  } from "#lib/components/niko-table/types.js"

  let {
    data,
    columns,
    filters = $bindable([]),
    slider,
    date,
    inHeader,
    ownTrigger = false,
  }: {
    data: Item[]
    columns: DataTableColumns<Item>
    filters?: { id: string; value: unknown }[]
    slider?: Partial<ComponentProps<typeof DataTableSliderFilter>>
    date?: Partial<ComponentProps<typeof DataTableDateFilter>>
    /** The piece in the header of `price` (slider) or `day` (dates). */
    inHeader?: "menu" | "actions"
    ownTrigger?: boolean
  } = $props()
</script>

{#snippet trigger({ props }: { props: Record<string, unknown> })}
  <button {...props} type="button">When</button>
{/snippet}

{#snippet priceHeader()}
  <DataTableColumnHeader>
    {#if slider && inHeader === "menu"}
      <DataTableColumnSliderFilterMenu {...slider as SliderFilterProps} />
    {:else if slider && inHeader === "actions"}
      <DataTableColumnActions>
        <DataTableColumnSliderFilterOptions {...slider as SliderFilterProps} />
      </DataTableColumnActions>
    {/if}
  </DataTableColumnHeader>
{/snippet}

{#snippet dayHeader()}
  <DataTableColumnHeader>
    {#if date && inHeader === "menu"}
      <DataTableColumnDateFilterMenu {...date as DateFilterProps} />
    {:else if date && inHeader === "actions"}
      <DataTableColumnActions>
        <DataTableColumnDateFilterOptions {...date as DateFilterProps} />
      </DataTableColumnActions>
    {/if}
  </DataTableColumnHeader>
{/snippet}

<DataTableRoot
  {data}
  {columns}
  bind:columnFilters={filters}
  {priceHeader}
  {dayHeader}
>
  {#if !inHeader && slider}
    <DataTableSliderFilter accessorKey="price" {...slider} />
  {/if}
  {#if !inHeader && date}
    {#if ownTrigger}
      <DataTableDateFilter accessorKey="day" {...date} {trigger} />
    {:else}
      <DataTableDateFilter accessorKey="day" {...date} />
    {/if}
  {/if}
  <DataTable>
    <DataTableHeader />
    <DataTableBody />
  </DataTable>
</DataTableRoot>
