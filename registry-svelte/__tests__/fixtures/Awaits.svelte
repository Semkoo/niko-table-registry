<script lang="ts">
  import type { Component } from "svelte"
  import DataTablePagination from "#lib/components/niko-table/components/DataTablePagination.svelte"
  import type { DataTableConfig } from "#lib/components/niko-table/types.js"
  import { columns, people } from "../helpers"
  import Table from "./Table.svelte"

  let { config, Child }: { config?: DataTableConfig; Child: Component } =
    $props()
</script>

<Table root={{ data: people(25), columns, config }}>
  <Child />
  <DataTablePagination />
</Table>
