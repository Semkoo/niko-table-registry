<script lang="ts">
  /** `GridComboboxCell` without the search box, for a short list. */
  import type { GridOption } from "./grid-option.svelte.js"
  import GridComboboxCell from "./GridComboboxCell.svelte"

  let props: {
    options: readonly GridOption[]
    placeholder: string
    /** Shown instead of the label of the picked option. */
    displayLabel?: string | null
  } = $props()
</script>

<GridComboboxCell {...props} searchable={false} />
