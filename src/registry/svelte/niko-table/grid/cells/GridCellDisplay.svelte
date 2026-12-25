<script lang="ts">
  /**
   * What a cell looks like while nobody edits it. Every kind of cell draws this,
   * and its editor only while `isEditing`: a table shows hundreds of cells and
   * edits one. A wrong cell says why in a tooltip.
   */
  import type { Snippet } from "svelte"
  import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
  } from "#lib/components/ui/tooltip/index.js"
  import { useGridCell } from "../lib/use-grid-cell.js"
  import GridCellButton from "./GridCellButton.svelte"

  let {
    align,
    children,
  }: {
    /** `right` for numbers. */
    align?: "left" | "right"
    children?: Snippet
  } = $props()

  const grid = useGridCell()
</script>

{#if grid.cell.status === "invalid" && grid.cell.error}
  <Tooltip>
    <TooltipTrigger>
      {#snippet child({ props })}
        <GridCellButton {...props} {align} {children} />
      {/snippet}
    </TooltipTrigger>
    <TooltipContent>{grid.cell.error}</TooltipContent>
  </Tooltip>
{:else}
  <GridCellButton {align} {children} />
{/if}
