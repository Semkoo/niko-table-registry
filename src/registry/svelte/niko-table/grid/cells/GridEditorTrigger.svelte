<script lang="ts">
  /** What a cell shows under its open list or calendar, which hang from it. */
  import type { Snippet } from "svelte"
  import { Button } from "#lib/components/ui/button/index.js"
  import { PopoverTrigger } from "#lib/components/ui/popover/index.js"
  import { useGridCell } from "../lib/use-grid-cell.js"
  import { cellTriggerClass } from "./cell-styles.js"

  let { children }: { children?: Snippet } = $props()

  const grid = useGridCell()
</script>

<PopoverTrigger>
  {#snippet child({ props })}
    <Button
      {...props}
      type="button"
      variant="ghost"
      aria-invalid={grid.cell.status === "invalid"}
      class={cellTriggerClass({
        status: grid.cell.status,
        isFocused: true,
        isSelected: grid.isSelected,
        isEmpty: grid.cell.status === "empty",
      })}
    >
      <span class="flex-1 truncate">{@render children?.()}</span>
      {#if grid.required}<span class="sr-only">Required</span>{/if}
    </Button>
  {/snippet}
</PopoverTrigger>
