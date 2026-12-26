<script lang="ts">
  /** A bound selection, with every function written inline. */
  import type { RowSelectionState } from "@tanstack/svelte-table"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { people, type Person } from "../helpers"

  let {
    onDraw,
    locked = "p4",
  }: { onDraw: (id: string) => void; locked?: string } = $props()

  let rowSelection = $state<RowSelectionState>({})
  const data = people(5)
  const drawn = (id: string) => {
    onDraw(id)
    return id
  }
  const columns: DataTableColumns<Person> = [{ id: "pick" }, { id: "plain" }]
</script>

<p>{Object.keys(rowSelection).length} picked</p>
<DataTableRoot
  bind:rowSelection
  {data}
  {columns}
  config={{ manualPagination: true, pageCount: 3 }}
  options={{ meta: { disableFlexFill: true } }}
  getRowId={row => row.id}
  getSubRows={() => undefined}
  getRowCanExpand={() => false}
  enableRowSelection={row => row.original.id !== locked}
>
  {#snippet pickCell({ row })}
    <button
      type="button"
      disabled={!row.getCanSelect()}
      onclick={() => row.toggleSelected()}
    >
      pick
    </button>
  {/snippet}
  {#snippet plainCell({ row })}{drawn(row.id)}{/snippet}
  <DataTable><DataTableHeader /><DataTableBody /></DataTable>
</DataTableRoot>
