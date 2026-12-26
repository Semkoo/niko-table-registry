<script lang="ts">
  /** The heading of a group of column options, with its help behind a "?". */
  import type { Snippet } from "svelte"
  import CircleHelp from "@lucide/svelte/icons/circle-question-mark"
  import { DropdownMenuLabel } from "#lib/components/ui/dropdown-menu/index.js"
  import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
  } from "#lib/components/ui/tooltip/index.js"

  let { children, help }: { children: Snippet; help: Snippet } = $props()
</script>

<DropdownMenuLabel
  class="flex items-center justify-between text-xs font-normal text-muted-foreground"
>
  <div class="flex items-center gap-2">{@render children()}</div>
  <Tooltip>
    <TooltipTrigger>
      {#snippet child({ props })}
        <!-- Out of the tab order: a menu's only stops are its items. -->
        <span {...props} tabindex="-1">
          <CircleHelp class="size-3.5 cursor-help" />
        </span>
      {/snippet}
    </TooltipTrigger>
    <TooltipContent side="right">{@render help()}</TooltipContent>
  </Tooltip>
</DropdownMenuLabel>
