<script lang="ts">
  /** `GridComboboxCell` without the search box, for a short list. */
  import type { ClassValue } from "svelte/elements"
  import type { GridOption } from "./grid-option.svelte.js"
  import GridComboboxCell from "./grid-combobox-cell.svelte"

  let props: {
    class?: ClassValue
    options: readonly GridOption[]
    placeholder: string
    /** Shown instead of the label of the picked option. */
    displayLabel?: string | null
  } = $props()
</script>

<GridComboboxCell {...props} searchable={false} />
