<script lang="ts">
  /** Brings back the last undone change, as Cmd/Ctrl+Shift+Z does. */
  import Redo2 from "@lucide/svelte/icons/redo-2"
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
        aria-label="Redo"
        disabled={!grid.canRedo}
        onclick={() => grid.redo()}
      >
        <Redo2 />
      </Button>
    {/snippet}
  </TooltipTrigger>
  <TooltipContent>
    Redo the last undone change (Cmd/Ctrl+Shift+Z)
  </TooltipContent>
</Tooltip>
