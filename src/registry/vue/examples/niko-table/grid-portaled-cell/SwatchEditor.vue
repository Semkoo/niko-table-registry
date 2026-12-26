<script setup lang="ts">
import { cellTriggerClass } from "@/components/niko-table/grid/cells/cell-styles"
import { useGridCell } from "@/components/niko-table/grid/lib/use-grid-cell"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import type { Swatch } from "./SwatchCell.vue"

defineProps<{ palette: Swatch[]; picked: Swatch | undefined }>()

const { cell, isSelected, commit, stopEditing } = useGridCell()

function pick(name: string) {
  commit({ raw: name, value: name, status: "valid" })
  stopEditing()
}
</script>

<template>
  <!-- A click outside and Escape close the popover, and with it the editor. -->
  <Popover default-open @update:open="open => open || stopEditing()">
    <PopoverTrigger as-child>
      <Button
        variant="ghost"
        :aria-invalid="cell.status === 'invalid'"
        :class="[
          cellTriggerClass({
            status: cell.status,
            isFocused: true,
            isSelected,
            isEmpty: cell.status === 'empty',
          }),
          'gap-2',
        ]"
      >
        <span
          v-if="picked"
          class="size-3 shrink-0 rounded-full border"
          :style="{ backgroundColor: picked.hex }"
        />
        <span class="flex-1 truncate text-left">
          {{ picked?.name ?? "Pick a color" }}
        </span>
      </Button>
    </PopoverTrigger>
    <!-- `data-grid-cell-editor`: the popover is outside of the grid on the page.
         This says it belongs to it, so a click in it keeps the cell open. -->
    <PopoverContent data-grid-cell-editor align="start" class="w-auto p-2">
      <div class="grid grid-cols-5 gap-1">
        <button
          v-for="{ name, hex } in palette"
          :key="name"
          type="button"
          :title="name"
          :aria-label="name"
          :aria-pressed="name === picked?.name"
          class="size-7 rounded-md border transition outline-none hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-ring aria-pressed:ring-offset-1 aria-pressed:ring-offset-background"
          :style="{ backgroundColor: hex }"
          @click="pick(name)"
        />
      </div>
    </PopoverContent>
  </Popover>
</template>
