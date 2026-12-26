<script lang="ts">
  /** The table of the Svelte home page, with switches to try it in many ways. */
  import DataTableClearFilter from "#lib/components/niko-table/components/data-table-clear-filter.svelte"
  import DataTableDateFilter from "#lib/components/niko-table/components/data-table-date-filter.svelte"
  import DataTableFacetedFilter from "#lib/components/niko-table/components/data-table-faceted-filter.svelte"
  import DataTableFilterMenu from "#lib/components/niko-table/components/data-table-filter-menu.svelte"
  import DataTableInlineFilter from "#lib/components/niko-table/components/data-table-inline-filter.svelte"
  import DataTableSliderFilter from "#lib/components/niko-table/components/data-table-slider-filter.svelte"
  import { Button } from "#lib/components/ui/button/index.js"
  import FilterModes from "./showcase/filter-modes.svelte"
  import ProductTable from "./showcase/product-table.svelte"
  import Segmented from "./showcase/segmented.svelte"
  import SegmentedItem from "./showcase/segmented-item.svelte"
  import { inStockOptions, makeProducts } from "./showcase/products.js"
  import type { FilterMode } from "./showcase/segmented.js"

  const ROW_COUNTS = [500, 10_000, 100_000, 500_000, 1_000_000]
  const compact = new Intl.NumberFormat("en-US", { notation: "compact" })

  let source = $state<"server" | "client">("server")
  let filters = $state<FilterMode>("menu")
  // Raw: Svelte would watch every field of a million rows.
  let rows = $state.raw(makeProducts(500))
  const count = $derived(rows.length.toLocaleString("en-US"))
  let buildMs = $state<number>()

  function regenerate(size: number) {
    const start = performance.now()
    rows = makeProducts(size)
    buildMs = Math.round(performance.now() - start)
  }

  // From a server the table holds one page, so it cannot count the options.
  const counts = $derived({
    showCounts: source === "client",
    dynamicCounts: source === "client",
  })
</script>

<div class="w-full min-w-0 space-y-4">
  <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
    <Segmented bind:value={source} label="Data">
      <SegmentedItem value="server">Server-side</SegmentedItem>
      <SegmentedItem value="client">Client-side</SegmentedItem>
    </Segmented>
    <FilterModes bind:mode={filters} />
  </div>
  <div class="flex flex-wrap items-center gap-2">
    <span class="text-sm text-muted-foreground">Stress test:</span>
    {#each ROW_COUNTS as size (size)}
      <Button
        type="button"
        size="sm"
        variant={size === rows.length ? "default" : "outline"}
        onclick={() => regenerate(size)}
      >
        {compact.format(size)} rows
      </Button>
    {/each}
    {#if buildMs !== undefined}
      <span class="text-xs text-muted-foreground tabular-nums">
        built {count} rows in {buildMs}ms
      </span>
    {/if}
  </div>
  <p class="text-sm text-muted-foreground" aria-live="polite">
    {#if source === "server"}
      The table holds one page of the {count} rows. Each sort, filter and page change
      asks the server (mocked in your browser).
    {:else}
      All {count} rows are in the browser. Sorting, filtering and paging happen right
      here.
    {/if}
  </p>

  <!-- Other rows are another table. Another filter style is not: each one reads
       the filters that are on. -->
  {#key `${source}-${rows.length}`}
    <ProductTable {rows} {source}>
      {#if filters === "faceted"}
        <DataTableFacetedFilter accessorKey="category" multiple {...counts} />
        <DataTableFacetedFilter accessorKey="brand" multiple {...counts} />
        <!-- "No" stays in the list after a pick of "Yes". -->
        <DataTableFacetedFilter
          accessorKey="inStock"
          options={inStockOptions}
          limitToFilteredRows={false}
          {...counts}
        />
        <DataTableSliderFilter accessorKey="price" />
        <DataTableDateFilter accessorKey="releaseDate" multiple />
        <DataTableClearFilter />
      {:else if filters === "menu"}
        <DataTableFilterMenu {...counts} />
      {:else}
        <DataTableInlineFilter class="order-last basis-full p-0" {...counts} />
      {/if}
    </ProductTable>
  {/key}
</div>
