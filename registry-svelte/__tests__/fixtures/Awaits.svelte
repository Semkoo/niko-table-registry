<script lang="ts">
  import type { Component } from "svelte"
  import DataTablePagination from "#lib/components/niko-table/components/data-table-pagination.svelte"
  import type {
    DataTableColumns,
    DataTableConfig,
  } from "#lib/components/niko-table/types.js"
  import { columns as both, people, type Person } from "../helpers"
  import Table from "./Table.svelte"

  let {
    config,
    Child,
    columns = both,
  }: {
    config?: DataTableConfig
    Child: Component
    columns?: DataTableColumns<Person>
  } = $props()
</script>

<Table root={{ data: people(25), columns, config }}>
  <Child />
  <DataTablePagination />
</Table>
