<script lang="ts">
  import type { ComponentProps } from "svelte"
  import DataTableViewDndMenu from "#lib/components/niko-table/components/data-table-view-dnd-menu.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import { columns, people } from "../helpers"
  import Capture from "./Capture.svelte"

  let {
    order = $bindable([]),
    menu = {},
    ownTrigger = false,
  }: {
    order?: string[]
    menu?: ComponentProps<typeof DataTableViewDndMenu>
    ownTrigger?: boolean
  } = $props()
</script>

<DataTableRoot
  bind:columnOrder={order}
  data={people(1)}
  columns={[{ id: "select" }, ...columns, { accessorKey: "id" }]}
>
  <Capture />
  {#if ownTrigger}
    <DataTableViewDndMenu {...menu}>
      {#snippet trigger({ props })}
        <button {...props} type="button">Mine</button>
      {/snippet}
    </DataTableViewDndMenu>
  {:else}
    <DataTableViewDndMenu {...menu} onReset={() => (order = [])} />
  {/if}
</DataTableRoot>
