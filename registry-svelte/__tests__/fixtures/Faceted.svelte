<script lang="ts" module>
  export type Product = {
    id: string
    brand: string
    kind: string
    maker?: { city: string }
  }
</script>

<script lang="ts">
  import type { ComponentProps } from "svelte"
  import DataTableFacetedFilter from "#lib/components/niko-table/components/data-table-faceted-filter.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import type { DataTableInstance } from "#lib/components/niko-table/types.js"
  import Grab from "./Grab.svelte"

  let {
    root,
    filter = {},
    ownTrigger = false,
    onTable,
  }: {
    root: ComponentProps<typeof DataTableRoot<Product>>
    filter?: Partial<ComponentProps<typeof DataTableFacetedFilter>>
    ownTrigger?: boolean
    onTable?: (table: DataTableInstance<Product>) => void
  } = $props()
</script>

<DataTableRoot {...root}>
  {#if ownTrigger}
    <DataTableFacetedFilter accessorKey="brand" {...filter}>
      {#snippet trigger({ props })}
        <button {...props} type="button">Mine</button>
      {/snippet}
    </DataTableFacetedFilter>
  {:else}
    <DataTableFacetedFilter accessorKey="brand" {...filter} />
  {/if}
  <Grab {onTable} />
</DataTableRoot>
