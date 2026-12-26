<script lang="ts" module>
  export type Item = { id: string | number; price?: unknown; day?: unknown }
</script>

<script lang="ts">
  /** Slider and date filters in the toolbar, or in the headers of a table. */
  import type { ComponentProps } from "svelte"
  import DataTableColumnActions from "#lib/components/niko-table/components/data-table-column-actions.svelte"
  import DataTableColumnDateFilterMenu from "#lib/components/niko-table/components/data-table-column-date-filter-menu.svelte"
  import DataTableColumnDateFilterOptions from "#lib/components/niko-table/components/data-table-column-date-filter-options.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnSliderFilterMenu from "#lib/components/niko-table/components/data-table-column-slider-filter-menu.svelte"
  import DataTableColumnSliderFilterOptions from "#lib/components/niko-table/components/data-table-column-slider-filter-options.svelte"
  import DataTableDateFilter from "#lib/components/niko-table/components/data-table-date-filter.svelte"
  import DataTableSliderFilter from "#lib/components/niko-table/components/data-table-slider-filter.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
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
