<script lang="ts">
  /** State the page holds with `bind:`. */
  import type {
    ColumnVisibilityState,
    SortingState,
  } from "@tanstack/svelte-table"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import { columns, people } from "../helpers"
  import Capture from "./Capture.svelte"
  import Marker from "./Marker.svelte"

  let { start }: { start?: SortingState } = $props()

  // svelte-ignore state_referenced_locally
  let sorting = $state(start)
  let columnVisibility = $state<ColumnVisibilityState>({})

  export const page = {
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

<DataTableRoot data={people(25)} {columns} bind:sorting bind:columnVisibility>
  <Capture />
  <Marker needs={{ enableSorting: true, enablePagination: true }} />
  <DataTable><DataTableBody /></DataTable>
</DataTableRoot>
