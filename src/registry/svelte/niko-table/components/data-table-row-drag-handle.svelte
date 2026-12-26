<script lang="ts">
  /**
   * The button a row is dragged by, for a cell of a table in a
   * `DataTableRowDndProvider`.
   *
   * @example
   * {#snippet dragCell()}<DataTableRowDragHandle />{/snippet}
   */
  import { getContext, type ComponentProps } from "svelte"
  import GripVertical from "@lucide/svelte/icons/grip-vertical"
  import { Button } from "#lib/components/ui/button/index.js"
  import { cn } from "#lib/utils.js"
  import { dndHandleKey, type DndHandle } from "../lib/dnd-list.js"

  let {
    class: className,
    children,
    ...props
  }: ComponentProps<typeof Button> = $props()

  const attachHandle = getContext<DndHandle | undefined>(dndHandleKey)
  if (!attachHandle) {
    throw new Error(
      "DataTableRowDragHandle must be used in a cell, with DataTableRowDndProvider around the table",
    )
  }
</script>

<!-- `touch-none`: a finger on the handle drags the row, not the page. -->
<Button
  aria-label="Drag to reorder"
  variant="ghost"
  size="icon"
  {...props}
  type="button"
  class={cn("size-8 cursor-grab touch-none active:cursor-grabbing", className)}
  {@attach attachHandle}
>
  {#if children}{@render children()}{:else}<GripVertical
      class="size-4 text-muted-foreground"
    />{/if}
</Button>
