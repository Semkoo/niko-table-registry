<script lang="ts">
  /** The checkbox column of the docs. The table refuses to select p1. */
  import { Checkbox } from "#lib/components/ui/checkbox/index.js"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import { columns, people } from "../helpers"
  import Capture from "./Capture.svelte"

  let { isLockedShown = false }: { isLockedShown?: boolean } = $props()
</script>

<DataTableRoot
  data={people(2)}
  columns={[{ id: "select" }, ...columns]}
  enableRowSelection={row => row.id !== "p1"}
>
  {#snippet selectHeader({ table })}
    <Checkbox
      bind:checked={
        () => table.getIsAllPageRowsSelected(),
        checked => table.toggleAllPageRowsSelected(checked)
      }
      bind:indeterminate={
        () =>
          table.getIsSomePageRowsSelected() &&
          !table.getIsAllPageRowsSelected(),
        () => {}
      }
      aria-label="Select all"
    />
  {/snippet}
  {#snippet selectCell({ row })}
    <Checkbox
      bind:checked={
        () => row.getIsSelected(), checked => row.toggleSelected(checked)
      }
      disabled={isLockedShown && !row.getCanSelect()}
      aria-label={row.id}
    />
  {/snippet}
  <Capture />
  <DataTable><DataTableHeader /><DataTableBody /></DataTable>
</DataTableRoot>
