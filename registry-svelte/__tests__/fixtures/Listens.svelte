<script lang="ts">
  /** Sets the page size while it is set up, and hears of every page state. */
  import { onDestroy } from "svelte"
  import type { PaginationState } from "@tanstack/svelte-table"
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import { columns, people } from "../helpers"
  import Self from "./Listens.svelte"
  import Table from "./Table.svelte"

  let {
    heard,
    inside = false,
  }: { heard: PaginationState[]; inside?: boolean } = $props()

  // svelte-ignore state_referenced_locally
  if (inside) {
    const { table } = useDataTable()
    const listener = table.baseAtoms.pagination.subscribe(value => {
      heard.push(value)
    })
    onDestroy(() => listener.unsubscribe())
    table.setPageSize(5)
  }
</script>

{#if !inside}
  <Table
    root={{ data: people(25), columns }}
    needs={{ enablePagination: true }}
  >
    <Self {heard} inside />
  </Table>
{/if}
