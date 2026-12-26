<script lang="ts">
  /**
   * A yes or no cell. It saves `"true"` and `"false"`. A click, Enter and Space
   * change it: there is no editor to open.
   */
  import { untrack } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import { Checkbox } from "#lib/components/ui/checkbox/index.js"
  import { cn } from "#lib/utils.js"
  import { useGridCell } from "../hooks/use-grid-cell.js"
  import { cellTriggerClass } from "./cell-styles.js"

  let {
    class: className,
    truthy = ["true", "1", "yes"],
    label,
  }: {
    class?: ClassValue
    /** The texts that count as ticked, in any case. */
    truthy?: readonly string[]
    /** The name of the column, for screen readers. */
    label?: string
  } = $props()

  const grid = useGridCell()

  const texts = $derived(truthy.map(text => text.toLowerCase()))
  const isChecked = $derived(texts.includes(grid.cell.raw.trim().toLowerCase()))

  function toggle() {
    // Ticked has to read back as ticked: save a text that `truthy` holds.
    const on = texts.includes("true") ? "true" : (truthy[0] ?? "true")
    const raw = isChecked ? "false" : on
    grid.commit({ raw, value: raw, status: "valid" })
  }

  // Enter, Space and typing open an editor. Here that means a change.
  $effect(() => {
    if (!grid.isEditing) return
    untrack(() => {
      toggle()
      grid.stopEditing()
    })
  })
</script>

<div
  class={cn(
    cellTriggerClass({
      status: grid.cell.status,
      isFocused: grid.isFocused,
      isSelected: grid.isSelected,
      isEmpty: false,
    }),
    "justify-center",
    className,
  )}
>
  <!-- A double-click is two changes: the cell would add a third. -->
  <Checkbox
    tabindex={-1}
    bind:checked={() => isChecked, toggle}
    aria-label={label ?? (isChecked ? "Checked" : "Unchecked")}
    required={grid.required}
    ondblclick={event => event.stopPropagation()}
  />
</div>
