<script lang="ts">
  /**
   * A button that shows the grid's keys in a dialog. It opens by itself; use
   * `bind:open` to open it from elsewhere, such as `DataGrid`'s
   * `onRequestShortcuts` (the `?` key).
   */
  import type { ClassValue } from "svelte/elements"
  import Keyboard from "@lucide/svelte/icons/keyboard"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
  } from "#lib/components/ui/dialog/index.js"
  import { Separator } from "#lib/components/ui/separator/index.js"
  import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
  } from "#lib/components/ui/tooltip/index.js"
  import GridShortcutsList from "./grid-shortcuts-list.svelte"

  let {
    class: className,
    open = $bindable(false),
  }: { class?: ClassValue; open?: boolean } = $props()
</script>

<Dialog bind:open={() => open, next => (open = next)}>
  <Tooltip>
    <TooltipTrigger>
      {#snippet child({ props: tooltip })}
        <DialogTrigger {...tooltip}>
          {#snippet child({ props })}
            <Button
              {...props}
              type="button"
              variant="outline"
              size="icon"
              class={className}
              aria-label="Keyboard shortcuts"
            >
              <Keyboard />
            </Button>
          {/snippet}
        </DialogTrigger>
      {/snippet}
    </TooltipTrigger>
    <TooltipContent>Keyboard shortcuts (?)</TooltipContent>
  </Tooltip>
  <DialogContent class="max-h-[85dvh] overflow-y-auto">
    <DialogHeader>
      <DialogTitle>Keyboard shortcuts</DialogTitle>
      <DialogDescription class="sr-only">
        The keys that work in the table.
      </DialogDescription>
    </DialogHeader>
    <Separator />
    <GridShortcutsList />
  </DialogContent>
</Dialog>
