<script lang="ts">
  /**
   * A cell with a list to pick from, with a search box. A pasted text that is not
   * in the list stays, in red.
   */
  import type { ClassValue } from "svelte/elements"
  import { useGridCell } from "../hooks/use-grid-cell.js"
  import { useOptionText, type GridOption } from "./grid-option.svelte.js"
  import GridCellDisplay from "./grid-cell-display.svelte"
  import GridComboboxEditor from "./grid-combobox-editor.svelte"

  let {
    class: className,
    options,
    placeholder,
    searchPlaceholder = "Search…",
    displayLabel,
    searchable = true,
  }: {
    class?: ClassValue
    options: readonly GridOption[]
    placeholder: string
    searchPlaceholder?: string
    /** Shown instead of the label of the picked option. */
    displayLabel?: string | null
    /** `false`: no search box. `GridSelectCell` is this. */
    searchable?: boolean
  } = $props()

  const grid = useGridCell()
  const text = useOptionText(() => ({ options, placeholder, displayLabel }))
</script>

{#if grid.isEditing}
  <GridComboboxEditor
    class={className}
    {options}
    text={text.current}
    {searchPlaceholder}
    {searchable}
  />
{:else}
  <GridCellDisplay class={className}>{text.current}</GridCellDisplay>
{/if}
