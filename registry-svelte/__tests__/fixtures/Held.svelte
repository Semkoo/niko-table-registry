<script lang="ts">
  /** A page that decides itself which page of rows is shown. */
  import type { PaginationState } from "@tanstack/svelte-table"
  import DataTablePagination from "#lib/components/niko-table/components/data-table-pagination.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import type { DataTableInitialState } from "#lib/components/niko-table/types.js"
  import { columns, people } from "../helpers"
  import Capture from "./Capture.svelte"

  let {
    start = { pageIndex: 0, pageSize: 10 },
    decide,
    initialState,
  }: {
    start?: PaginationState
    decide: (next: PaginationState) => PaginationState | undefined
    initialState?: DataTableInitialState
  } = $props()

  // svelte-ignore state_referenced_locally
  let pagination = $state.raw<PaginationState | undefined>(start)

  export const clear = () => (pagination = undefined)
</script>

<DataTableRoot
  data={people(25)}
  {columns}
  {initialState}
  bind:pagination={
    () => pagination,
    next => (pagination = (next && decide(next)) ?? pagination)
  }
>
  <Capture />
  <DataTable><DataTableBody /></DataTable>
  <DataTablePagination />
</DataTableRoot>
