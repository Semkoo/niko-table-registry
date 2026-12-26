<script lang="ts">
  /** Column widths that the browser remembers. */
  import DataTableColumnAutoFit from "#lib/components/niko-table/components/DataTableColumnAutoFit.svelte"
  import DataTableColumnResize from "#lib/components/niko-table/components/DataTableColumnResize.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import { useColumnSizingPersistence } from "#lib/components/niko-table/hooks/use-column-sizing-persistence.svelte.js"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { people, type Person } from "../helpers"

  let {
    storageKey,
    withAutoFit = false,
  }: { storageKey: string; withAutoFit?: boolean } = $props()

  const columns: DataTableColumns<Person> = [
    { accessorKey: "name", header: "Name", size: 100 },
    { accessorKey: "age", header: "Age", size: 80, maxSize: 200 },
    { accessorKey: "name.length", header: "Letters", size: 60 },
  ]
  const saved = useColumnSizingPersistence(() => storageKey)
</script>

<button type="button" onclick={saved.resetColumnSizing}>Reset widths</button>
<DataTableRoot
  bind:columnSizing={saved.columnSizing}
  data={people(3)}
  {columns}
  initialState={{ columnPinning: { start: [], end: ["age"] } }}
>
  <DataTableColumnResize />
  {#if withAutoFit}<DataTableColumnAutoFit />{/if}
  <DataTable><DataTableHeader /><DataTableBody /></DataTable>
</DataTableRoot>
