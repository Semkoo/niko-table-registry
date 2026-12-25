<script lang="ts">
  /**
   * A cell with a list to pick from, with a search box. A pasted text that is not
   * in the list stays, in red.
   */
  import { useGridCell } from "../lib/use-grid-cell.js"
  import { useOptionText, type GridOption } from "./grid-option.svelte.js"
  import GridCellDisplay from "./GridCellDisplay.svelte"
  import GridComboboxEditor from "./GridComboboxEditor.svelte"

  let {
    options,
    placeholder,
    searchPlaceholder = "Search…",
    displayLabel,
    searchable = true,
  }: {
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
    {options}
    text={text.current}
    {searchPlaceholder}
    {searchable}
  />
{:else}
  <GridCellDisplay>{text.current}</GridCellDisplay>
{/if}
