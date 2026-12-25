<script lang="ts">
  /** Takes back the last change, as Cmd/Ctrl+Z does. */
  import Undo2 from "@lucide/svelte/icons/undo-2"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
  } from "#lib/components/ui/tooltip/index.js"
  import { useDataGridContext } from "../lib/use-data-grid-context.js"

  const { grid } = useDataGridContext()
</script>

<Tooltip>
  <TooltipTrigger>
    {#snippet child({ props })}
      <Button
        {...props}
        type="button"
        variant="outline"
        size="icon"
        aria-label="Undo"
        disabled={!grid.canUndo}
        onclick={() => grid.undo()}
      >
        <Undo2 />
      </Button>
    {/snippet}
  </TooltipTrigger>
  <TooltipContent>Undo the last change (Cmd/Ctrl+Z)</TooltipContent>
</Tooltip>
