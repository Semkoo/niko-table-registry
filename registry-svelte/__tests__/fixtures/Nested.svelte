<script lang="ts">
  /** A table inside a cell, and one inside the open content, of another. */
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/DataTableVirtualizedBody.svelte"
  import { columns, people, type Person } from "../helpers"

  let {
    onRowClick,
    isVirtual = false,
  }: { onRowClick: (row: Person) => void; isVirtual?: boolean } = $props()

  const Body = $derived(isVirtual ? DataTableVirtualizedBody : DataTableBody)
</script>

{#snippet inner(name: string)}
  <DataTableRoot data={[{ id: "p0", name, age: 1 }]} {columns}>
    <DataTable><DataTableBody /></DataTable>
  </DataTableRoot>
{/snippet}

<DataTableRoot
  data={people(1)}
  {columns}
  initialState={{ expanded: { p0: true } }}
>
  {#snippet ageCell()}{@render inner("In a cell")}{/snippet}
  {#snippet expandedRow()}{@render inner("In the open row")}{/snippet}
  <DataTable height={400}><Body {onRowClick} /></DataTable>
</DataTableRoot>
