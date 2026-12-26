<script lang="ts">
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import Capture from "./Capture.svelte"

  type Node = { id: string; name: string; subRows?: Node[] }
  const nodes: Node[] = [
    { id: "a", name: "A", subRows: [{ id: "a1", name: "A1" }] },
    { id: "b", name: "B" },
  ]
</script>

<DataTableRoot
  data={nodes}
  columns={[{ accessorKey: "name" }]}
  config={{ enableExpanding: true }}
  getSubRows={node => node.subRows}
>
  {#snippet nameCell({ row })}* {row.original.name}{/snippet}
  <Capture />
  <DataTable><DataTableBody /></DataTable>
</DataTableRoot>
