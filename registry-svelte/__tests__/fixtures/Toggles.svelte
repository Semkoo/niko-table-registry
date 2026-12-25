<script lang="ts">
  /** A checkbox of the page's own that knows about Shift. */
  import { useDataTable } from "#lib/components/niko-table/lib/use-data-table.svelte.js"

  const { table, toggleRowSelection } = useDataTable()
</script>

{#each table.getRowModel().rows as row (row.id)}
  <button
    type="button"
    aria-pressed={row.getIsSelected()}
    onclick={event => toggleRowSelection(row.id, event.shiftKey)}
  >
    {row.id}
  </button>
{/each}
