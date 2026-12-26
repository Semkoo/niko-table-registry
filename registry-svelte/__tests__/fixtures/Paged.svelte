<script lang="ts">
  import type { ComponentProps } from "svelte"
  import DataTablePagination from "#lib/components/niko-table/components/data-table-pagination.svelte"
  import Table from "./Table.svelte"

  let {
    root,
    bar = {},
  }: {
    root: ComponentProps<typeof Table>["root"]
    bar?: ComponentProps<typeof DataTablePagination>
  } = $props()
</script>

<Table {root}><DataTablePagination {...bar} /></Table>
