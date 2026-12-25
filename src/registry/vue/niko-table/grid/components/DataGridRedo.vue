<script setup lang="ts">
/** Brings back the last undone change, as Cmd/Ctrl+Shift+Z does. */
import { Redo2 } from "@lucide/vue"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useDataGridContext } from "../lib/use-data-grid-context"

const { grid } = useDataGridContext()
</script>

<template>
  <Tooltip>
    <TooltipTrigger as-child>
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Redo"
        :disabled="!grid.canRedo"
        @click="grid.redo()"
      >
        <Redo2 />
      </Button>
    </TooltipTrigger>
    <TooltipContent
      >Redo the last undone change (Cmd/Ctrl+Shift+Z)</TooltipContent
    >
  </Tooltip>
</template>
