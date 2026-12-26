<script lang="ts">
  import { cellTriggerClass } from "#lib/components/niko-table/grid/cells/cell-styles.js"
  import { useGridCell } from "#lib/components/niko-table/grid/hooks/use-grid-cell.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    Popover,
    PopoverContent,
    PopoverTrigger,
  } from "#lib/components/ui/popover/index.js"
  import { cn } from "#lib/utils.js"
  import type { Swatch } from "./swatch-cell.svelte"

  let { palette, picked }: { palette: Swatch[]; picked: Swatch | undefined } =
    $props()

  const grid = useGridCell()

  function pick(name: string) {
    grid.commit({ raw: name, value: name, status: "valid" })
    grid.stopEditing()
  }
</script>

<!-- A click outside and Escape close the popover, and with it the editor. -->
<Popover bind:open={() => true, open => open || grid.stopEditing()}>
  <PopoverTrigger>
    {#snippet child({ props })}
      <Button
        {...props}
        type="button"
        variant="ghost"
        aria-invalid={grid.cell.status === "invalid"}
        class={cn(
          cellTriggerClass({
            status: grid.cell.status,
            isFocused: true,
            isSelected: grid.isSelected,
            isEmpty: grid.cell.status === "empty",
          }),
          "gap-2",
        )}
      >
        {#if picked}
          <span
            class="size-3 shrink-0 rounded-full border"
            style:background-color={picked.hex}
          ></span>
        {/if}
        <span class="flex-1 truncate text-left">
          {picked?.name ?? "Pick a color"}
        </span>
      </Button>
    {/snippet}
  </PopoverTrigger>
  <!-- `data-grid-cell-editor`: the popover is outside of the grid on the page.
       This says it belongs to it, so a click in it keeps the cell open. -->
  <PopoverContent data-grid-cell-editor align="start" class="w-auto p-2">
    <div class="grid grid-cols-5 gap-1">
      {#each palette as { name, hex } (name)}
        <button
          type="button"
          title={name}
          aria-label={name}
          aria-pressed={name === picked?.name}
          class="size-7 rounded-md border transition outline-none hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-ring aria-pressed:ring-offset-1 aria-pressed:ring-offset-background"
          style:background-color={hex}
          onclick={() => pick(name)}
        ></button>
      {/each}
    </div>
  </PopoverContent>
</Popover>
