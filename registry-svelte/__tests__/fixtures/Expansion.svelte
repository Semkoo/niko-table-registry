<script lang="ts">
  /** Rows that open, all but the second. */
  import type { ExpandedState } from "@tanstack/svelte-table"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import type { Person } from "../helpers"

  let {
    data,
    expanded,
    onDraw = () => {},
  }: {
    data: Person[]
    expanded: { value: ExpandedState }
    /** Each time a cell that does not read the state is drawn. */
    onDraw?: (id: string) => void
  } = $props()

  const drawn = (id: string) => {
    onDraw(id)
    return id
  }
  const columns: DataTableColumns<Person> = [
    { id: "expand", header: "" },
    { accessorKey: "name" },
    { id: "plain", header: "" },
  ]
</script>

<DataTableRoot
  bind:expanded={expanded.value}
  {data}
  {columns}
  getRowCanExpand={row => row.original.id !== "p1"}
>
  {#snippet expandCell({ row })}
    {#if row.getCanExpand()}
      <button type="button" onclick={() => row.toggleExpanded()}>open</button>
    {/if}
  {/snippet}
  {#snippet plainCell({ row })}{drawn(row.id)}{/snippet}
  {#snippet expandedRow({ row })}
    <p class="details">About {row.original.name}</p>
  {/snippet}
  <DataTable><DataTableHeader /><DataTableBody /></DataTable>
</DataTableRoot>
