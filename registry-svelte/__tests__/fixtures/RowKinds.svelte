<script lang="ts">
  /** Open rows with state of their own, for a render on the server. */
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import { people } from "../helpers"

  let { kind }: { kind: "tree" | "expansion" } = $props()

  const all = people(3)
</script>

{#snippet details()}Details{/snippet}

<DataTableRoot
  data={all.slice(0, 2)}
  columns={[{ accessorKey: "name" }]}
  config={{ enableExpanding: true }}
  initialState={{ expanded: true }}
  getSubRows={person =>
    kind === "tree" && person.id === "p0" ? all.slice(2) : []}
  expandedRow={kind === "expansion" ? details : undefined}
>
  <DataTable><DataTableBody /></DataTable>
</DataTableRoot>
