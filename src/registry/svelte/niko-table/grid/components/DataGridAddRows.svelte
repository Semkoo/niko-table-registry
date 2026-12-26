<script lang="ts">
  /** Adds empty rows at the end. Nest your own text to replace "Add 5 rows". */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import Plus from "@lucide/svelte/icons/plus"
  import { Button } from "#lib/components/ui/button/index.js"
  import { useDataGridContext } from "../hooks/use-data-grid-context.js"

  let {
    class: className,
    count = 5,
    children,
  }: { class?: ClassValue; count?: number; children?: Snippet } = $props()

  const context = useDataGridContext()
  const { grid } = context

  function add() {
    const [first] = grid.addRows(count)
    const [columnId] = context.columnIds
    // The grid scrolls to the active cell, so the new rows come into view.
    if (first && columnId) grid.selectCell({ rowId: first.id, columnId })
  }
</script>

<Button
  type="button"
  variant="outline"
  class={className}
  disabled={grid.rows.length >= grid.maxRows}
  onclick={add}
>
  <Plus />
  {#if children}
    {@render children()}
  {:else}
    {count === 1 ? "Add row" : `Add ${count} rows`}
  {/if}
</Button>
