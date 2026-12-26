<script lang="ts">
  /**
   * The button in `GridCellDisplay`. A plain one: a fast scroll draws hundreds of
   * them, and the cell's style replaces nearly all that shadcn-svelte's adds.
   */
  import type { HTMLButtonAttributes } from "svelte/elements"
  import { cn } from "#lib/utils.js"
  import { useGridCell } from "../hooks/use-grid-cell.js"
  import { cellTriggerClass } from "./cell-styles.js"

  let {
    class: className,
    align,
    children,
    ...props
  }: HTMLButtonAttributes & { align?: "left" | "right" } = $props()

  const grid = useGridCell()
</script>

<button
  {...props}
  type="button"
  tabindex="-1"
  class={cn(
    cellTriggerClass({
      status: grid.cell.status,
      isFocused: grid.isFocused,
      isSelected: grid.isSelected,
      isEmpty: grid.cell.status === "empty",
    }),
    "block leading-9 select-none",
    align === "right" && "text-right",
    className,
  )}
>
  {@render children?.()}
</button>
