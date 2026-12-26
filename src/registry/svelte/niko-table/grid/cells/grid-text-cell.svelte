<script lang="ts">
  /**
   * A text cell. Double-click it, press Enter or start typing to edit.
   *
   * @example
   * <DataGridCell row={row.original} columnId="name">
   *   <GridTextCell {resolveCell} placeholder="Name" />
   * </DataGridCell>
   */
  import type { ClassValue, HTMLInputAttributes } from "svelte/elements"
  import { useGridCell, type ResolveCell } from "../hooks/use-grid-cell.js"
  import GridCellDisplay from "./grid-cell-display.svelte"
  import GridTextEditor from "./grid-text-editor.svelte"

  let {
    class: className,
    resolveCell,
    placeholder,
    align,
    inputmode,
    format,
  }: {
    class?: ClassValue
    /** Turns the typed text into a cell. */
    resolveCell: ResolveCell
    placeholder?: string
    /** `right` for numbers. */
    align?: "left" | "right"
    /** The keyboard a phone shows, such as `decimal`. */
    inputmode?: HTMLInputAttributes["inputmode"]
    /** How a valid value is shown, such as `25` as `$25.00`. Editing shows `25`. */
    format?: (raw: string) => string
  } = $props()

  const grid = useGridCell()
  const text = $derived.by(() => {
    const { raw, status } = grid.cell
    return format && status === "valid" ? format(raw) : raw
  })
</script>

{#if grid.isEditing}
  <GridTextEditor
    class={className}
    {resolveCell}
    {placeholder}
    {align}
    {inputmode}
  />
{:else}
  <GridCellDisplay class={className} {align}>
    {text || placeholder}
  </GridCellDisplay>
{/if}
