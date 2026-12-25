<script lang="ts">
  /** Draws its own checkbox text, to count what is drawn again. */
  import { renderSnippet } from "@tanstack/svelte-table"
  import type {
    DataTableCellContext,
    DataTableColumns,
  } from "#lib/components/niko-table/types.js"
  import { people, type Person } from "../helpers"
  import Table from "./Table.svelte"

  let { onDraw }: { onDraw: (id: string) => void } = $props()

  const data = people(3)
  const drawn = (id: string) => {
    onDraw(id)
    return ""
  }
  const columns: DataTableColumns<Person> = [
    { id: "select", header: "", cell: context => renderSnippet(mark, context) },
    { accessorKey: "name", cell: context => renderSnippet(name, context) },
  ]
</script>

{#snippet mark({ row }: DataTableCellContext<Person>)}
  {row.getIsSelected() ? "on" : "off"}
{/snippet}
{#snippet name({ row }: DataTableCellContext<Person>)}
  {drawn(row.id)}{row.original.name}
{/snippet}

<Table root={{ data, columns }} />
