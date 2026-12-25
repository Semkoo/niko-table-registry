<script lang="ts">
  /** A page that decides itself which page of rows is shown. */
  import type { PaginationState } from "@tanstack/svelte-table"
  import DataTablePagination from "#lib/components/niko-table/components/DataTablePagination.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import { columns, people } from "../helpers"
  import Capture from "./Capture.svelte"

  let {
    start = { pageIndex: 0, pageSize: 10 },
    decide,
  }: {
    start?: PaginationState
    decide: (next: PaginationState) => PaginationState | undefined
  } = $props()

  // svelte-ignore state_referenced_locally
  let pagination = $state.raw(start)
</script>

<DataTableRoot
  data={people(25)}
  {columns}
  bind:pagination={
    () => pagination, next => (pagination = decide(next) ?? pagination)
  }
>
  <Capture />
  <DataTable><DataTableBody /></DataTable>
  <DataTablePagination />
</DataTableRoot>
