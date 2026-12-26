<script lang="ts">
  /** State the page holds with `bind:`. */
  import type {
    ColumnVisibilityState,
    SortingState,
  } from "@tanstack/svelte-table"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import type {
    DataTableInitialState,
    GlobalFilter,
  } from "#lib/components/niko-table/types.js"
  import { columns, people } from "../helpers"
  import Capture from "./Capture.svelte"
  import Marker from "./Marker.svelte"

  let {
    start,
    initialState,
  }: { start?: SortingState; initialState?: DataTableInitialState } = $props()

  // svelte-ignore state_referenced_locally
  let sorting = $state(start)
  let columnVisibility = $state<ColumnVisibilityState>({})

  let globalFilter = $state<GlobalFilter>()

  export const page = {
    get globalFilter() {
      return globalFilter
    },
    set globalFilter(value) {
      globalFilter = value
    },
    get sorting() {
      return sorting
    },
    set sorting(value) {
      sorting = value
    },
    get columnVisibility() {
      return columnVisibility
    },
  }
</script>

<DataTableRoot
  data={people(25)}
  {columns}
  {initialState}
  bind:sorting
  bind:globalFilter
  bind:columnVisibility
>
  <Capture />
  <Marker
    needs={{
      enableSorting: true,
      enablePagination: true,
      enableFilters: true,
    }}
  />
  <DataTable><DataTableBody /></DataTable>
</DataTableRoot>
