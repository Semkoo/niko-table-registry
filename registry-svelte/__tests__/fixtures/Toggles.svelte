<script lang="ts">
  /** The checkbox of the docs (`useDataTable`), which knows about Shift. */
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import { Checkbox } from "#lib/components/ui/checkbox/index.js"

  const { table, toggleRowSelection } = useDataTable()
  let isShift = false
  const noteShift = (event: { shiftKey: boolean }) => (isShift = event.shiftKey)
</script>

{#each table.getRowModel().rows as row (row.id)}
  <Checkbox
    aria-label={row.id}
    onclick={noteShift}
    onkeydown={noteShift}
    bind:checked={
      () => row.getIsSelected(), () => toggleRowSelection(row.id, isShift)
    }
  />
{/each}
