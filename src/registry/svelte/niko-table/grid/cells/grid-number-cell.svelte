<script lang="ts">
  /**
   * `GridTextCell` for numbers: on the right, and with the number keys on a
   * phone. Your `resolveCell` says what a number is.
   */
  import type { ClassValue } from "svelte/elements"
  import type { ResolveCell } from "../hooks/use-grid-cell.js"
  import GridTextCell from "./grid-text-cell.svelte"

  let props: {
    class?: ClassValue
    /** Turns the typed text into a cell. */
    resolveCell: ResolveCell
    placeholder?: string
    /** How a valid value is shown, such as `25` as `$25.00`. Editing shows `25`. */
    format?: (raw: string) => string
  } = $props()
</script>

<GridTextCell {...props} align="right" inputmode="decimal" />
