<script lang="ts">
  import type { ComponentProps } from "svelte"
  import DataTableViewMenu from "#lib/components/niko-table/components/data-table-view-menu.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { people, type Person } from "../helpers"
  import Table from "./Table.svelte"

  let {
    columns,
    data = people(3),
    menu = {},
    ownTrigger = false,
  }: {
    columns: DataTableColumns<Person>
    data?: Person[]
    menu?: ComponentProps<typeof DataTableViewMenu>
    ownTrigger?: boolean
  } = $props()
</script>

<Table root={{ data, columns }}>
  {#if ownTrigger}
    <DataTableViewMenu {...menu}>
      {#snippet trigger({ props })}
        <button {...props} type="button">Mine</button>
      {/snippet}
    </DataTableViewMenu>
  {:else}
    <DataTableViewMenu {...menu} />
  {/if}
</Table>
