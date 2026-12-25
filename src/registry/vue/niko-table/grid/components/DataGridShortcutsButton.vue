<script setup lang="ts">
/**
 * A button that shows the grid's keys in a dialog. It opens by itself; bind
 * `v-model:open` to open it from elsewhere, such as `DataGrid`'s
 * `@request-shortcuts` (the `?` key).
 */
import { Keyboard } from "@lucide/vue"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import GridShortcutsList from "./GridShortcutsList.vue"

const open = defineModel<boolean>("open", { default: false })
</script>

<template>
  <Dialog v-model:open="open">
    <Tooltip>
      <TooltipTrigger as-child>
        <DialogTrigger as-child>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Keyboard shortcuts"
          >
            <Keyboard />
          </Button>
        </DialogTrigger>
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
</template>
