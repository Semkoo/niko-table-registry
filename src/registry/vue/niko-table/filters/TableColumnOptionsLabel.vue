<script setup lang="ts">
/** The heading of a group of column options, with its help behind a "?". */
import { CircleHelp } from "@lucide/vue"
import { DropdownMenuLabel } from "@/components/ui/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
</script>

<template>
  <DropdownMenuLabel
    class="flex items-center justify-between text-xs font-normal text-muted-foreground"
  >
    <div class="flex items-center gap-2"><slot /></div>
    <Tooltip>
      <TooltipTrigger as-child>
        <!-- Out of the tab order: a menu's only stops are its items. -->
        <CircleHelp :tabindex="-1" class="size-3.5 cursor-help" />
      </TooltipTrigger>
      <TooltipContent side="right"><slot name="help" /></TooltipContent>
    </Tooltip>
  </DropdownMenuLabel>
</template>
