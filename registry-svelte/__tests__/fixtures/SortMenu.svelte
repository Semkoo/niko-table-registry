<script lang="ts" module>
  export type Row = {
    id: string
    name: string
    city: string
    age: number
    note: string
    boss?: { city: string }
  }
</script>

<script lang="ts">
  import type { ComponentProps } from "svelte"
  import type { SortingState } from "@tanstack/svelte-table"
  import DataTableSortMenu from "#lib/components/niko-table/components/data-table-sort-menu.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"

  let {
    root,
    menu = {},
    sorting = $bindable(),
  }: {
    root: ComponentProps<typeof DataTableRoot<Row>>
    menu?: ComponentProps<typeof DataTableSortMenu>
    sorting?: SortingState
  } = $props()
</script>

<DataTableRoot {...root} bind:sorting>
  <DataTableSortMenu {...menu} />
</DataTableRoot>
