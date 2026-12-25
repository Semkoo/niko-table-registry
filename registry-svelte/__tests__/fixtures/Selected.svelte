<script lang="ts">
  /** A page that holds the selection. */
  import type { RowSelectionState } from "@tanstack/svelte-table"
  import DataTableSelectionBar from "#lib/components/niko-table/components/DataTableSelectionBar.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import { columns, people } from "../helpers"
  import Capture from "./Capture.svelte"

  let rowSelection = $state<RowSelectionState>({ p1: true })
</script>

<DataTableRoot data={people(3)} {columns} bind:rowSelection>
  <Capture />
  <DataTableSelectionBar
    selectedCount={Object.keys(rowSelection).length}
    onClear={() => (rowSelection = {})}
  />
</DataTableRoot>
