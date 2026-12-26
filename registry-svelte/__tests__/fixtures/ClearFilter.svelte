<script lang="ts">
  import type { ComponentProps } from "svelte"
  import DataTableClearFilter from "#lib/components/niko-table/components/data-table-clear-filter.svelte"
  import type { DataTableInitialState } from "#lib/components/niko-table/types.js"
  import { columns, people } from "../helpers"
  import Table from "./Table.svelte"

  let {
    initialState = {},
    button = {},
  }: {
    initialState?: DataTableInitialState
    button?: ComponentProps<typeof DataTableClearFilter>
  } = $props()
</script>

<Table root={{ data: people(5), columns, initialState }}>
  <DataTableClearFilter {...button} />
</Table>
