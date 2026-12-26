<script lang="ts">
  /** A date cell with a calendar. It saves `YYYY-MM-DD`. */
  import type { ClassValue } from "svelte/elements"
  import type { DateValue } from "@internationalized/date"
  import { useGridCell } from "../hooks/use-grid-cell.js"
  import GridCellDisplay from "./grid-cell-display.svelte"
  import GridDateEditor from "./grid-date-editor.svelte"

  let {
    class: className,
    placeholder,
    isDateDisabled,
  }: {
    class?: ClassValue
    placeholder?: string
    /**
     * Days one cannot pick, such as the ones outside a season. Only the calendar
     * asks: check pasted dates in `resolveCell`.
     */
    isDateDisabled?: (date: DateValue) => boolean
  } = $props()

  const grid = useGridCell()
</script>

{#if grid.isEditing}
  <GridDateEditor class={className} {placeholder} {isDateDisabled} />
{:else}
  <GridCellDisplay class={className}>
    {grid.cell.raw || placeholder}
  </GridCellDisplay>
{/if}
