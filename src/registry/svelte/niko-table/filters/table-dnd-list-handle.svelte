<script lang="ts">
  /** The button a row of `TableDndList` is dragged by. */
  import { getContext, type ComponentProps } from "svelte"
  import Grip from "@lucide/svelte/icons/grip"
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
    throw new Error("TableDndListHandle must be used within TableDndListItem")
  }
</script>

<!-- `touch-none`: a finger on the handle drags the row, not the page. -->
<Button
  aria-label="Reorder"
  variant="outline"
  size="icon"
  {...props}
  type="button"
  class={cn("size-8 shrink-0 cursor-grab touch-none rounded", className)}
  {@attach attachHandle}
>
  {#if children}{@render children()}{:else}<Grip />{/if}
</Button>
