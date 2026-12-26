<script lang="ts">
  import type { ComponentProps } from "svelte"
  import DataTableSearchFilter from "#lib/components/niko-table/components/data-table-search-filter.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { columns as allColumns, people, type Person } from "../helpers"
  import Table from "./Table.svelte"

  let {
    data = people(3),
    columns = allColumns,
    box = {},
    start,
    hold,
    initialSearch,
  }: {
    data?: Person[]
    columns?: DataTableColumns<Person>
    box?: ComponentProps<typeof DataTableSearchFilter>
    /** What the page's own variable starts with. */
    start?: string
    /** Binds the box: `page` with a variable, `short` to 3 letters of it. */
    hold?: "page" | "short"
    initialSearch?: string
  } = $props()

  // svelte-ignore state_referenced_locally
  let search = $state(start)

  export const page = {
    get search() {
      return search
    },
    set search(value) {
      search = value
    },
  }
</script>

<Table
  root={{ data, columns, initialState: { globalFilter: initialSearch ?? "" } }}
>
  {#if hold === "page"}
    <DataTableSearchFilter {...box} bind:value={search} />
  {:else if hold === "short"}
    <DataTableSearchFilter
      {...box}
      bind:value={() => search, next => (search = next?.slice(0, 3))}
    />
  {:else}
    <DataTableSearchFilter {...box} />
  {/if}
</Table>
