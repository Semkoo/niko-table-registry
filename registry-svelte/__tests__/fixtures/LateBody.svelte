<script lang="ts">
  import type { ComponentProps } from "svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import { columns, people, type Person } from "../helpers"

  let {
    show,
    onScroll,
  }: {
    show: boolean
    onScroll: ComponentProps<typeof DataTableBody<Person>>["onScroll"]
  } = $props()
</script>

<DataTableRoot data={people(3)} {columns}>
  <DataTable>
    {#if show}<DataTableBody {onScroll} />{/if}
  </DataTable>
</DataTableRoot>
