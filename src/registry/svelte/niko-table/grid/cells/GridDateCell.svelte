<script lang="ts">
  /** A date cell with a calendar. It saves `YYYY-MM-DD`. */
  import type { DateValue } from "@internationalized/date"
  import { useGridCell } from "../lib/use-grid-cell.js"
  import GridCellDisplay from "./GridCellDisplay.svelte"
  import GridDateEditor from "./GridDateEditor.svelte"

  let {
    placeholder,
    isDateDisabled,
  }: {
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
  <GridDateEditor {placeholder} {isDateDisabled} />
{:else}
  <GridCellDisplay>{grid.cell.raw || placeholder}</GridCellDisplay>
{/if}
