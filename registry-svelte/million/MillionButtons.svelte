<script lang="ts">
  /** What a page does from its own code: go to a row, and open the last. */
  import {
    useDataTable,
    useDataTableScroll,
  } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import { Button } from "#lib/components/ui/button/index.js"

  const { table } = useDataTable()
  const { scrollRowIntoView } = useDataTableScroll()
</script>

{#each [1, 400_000, 1_000_000] as row (row)}
  <Button type="button" onclick={() => scrollRowIntoView(row - 1)}>
    Go to {row}
  </Button>
{/each}
<Button
  type="button"
  onclick={() => table.getRowModel().rows.at(-1)?.toggleExpanded()}
>
  Open the last
</Button>
