<script lang="ts">
  /**
   * What a cell looks like while nobody edits it. Every kind of cell draws this,
   * and its editor only while `isEditing`: a table shows hundreds of cells and
   * edits one. A wrong cell says why in a tooltip.
   */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
  } from "#lib/components/ui/tooltip/index.js"
  import { useGridCell } from "../hooks/use-grid-cell.js"
  import GridCellButton from "./grid-cell-button.svelte"

  let {
    class: className,
    align,
    children,
  }: {
    class?: ClassValue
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
        <GridCellButton {...props} class={className} {align} {children} />
      {/snippet}
    </TooltipTrigger>
    <TooltipContent>{grid.cell.error}</TooltipContent>
  </Tooltip>
{:else}
  <GridCellButton class={className} {align} {children} />
{/if}
