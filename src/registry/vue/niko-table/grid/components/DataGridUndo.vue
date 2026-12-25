<script setup lang="ts">
/** Takes back the last change, as Cmd/Ctrl+Z does. */
import { Undo2 } from "@lucide/vue"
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
        aria-label="Undo"
        :disabled="!grid.canUndo"
        @click="grid.undo()"
      >
        <Undo2 />
      </Button>
    </TooltipTrigger>
    <TooltipContent>Undo the last change (Cmd/Ctrl+Z)</TooltipContent>
  </Tooltip>
</template>
