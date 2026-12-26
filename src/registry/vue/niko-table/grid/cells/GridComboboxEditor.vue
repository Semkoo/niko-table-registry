<script setup lang="ts">
/** The open list of `GridComboboxCell` and `GridSelectCell`. */
import { useId, type VNode } from "vue"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { useGridCell } from "../lib/use-grid-cell"
import { cellTriggerClass } from "./cell-styles"
import type { GridOption } from "./grid-option"

defineProps<{
  options: readonly GridOption[]
  text: string
  searchPlaceholder: string
  searchable: boolean
}>()

const { cell, isSelected, required, editSeed, stopEditing, commit } =
  useGridCell()
const listId = useId()

/** The key that opened the editor is the start of the search. */
function seedSearch({ el }: VNode) {
  const input = (el as HTMLElement).querySelector("input")
  if (!input || !editSeed.value) return
  input.value = editSeed.value
  input.dispatchEvent(new Event("input", { bubbles: true }))
}

function pick({ label, value }: GridOption) {
  // The same choice again is no edit, and no undo step.
  const now = cell.value
  if (now.value !== value || now.raw !== label || now.status !== "valid") {
    commit({ raw: label, value, status: "valid" })
  }
  stopEditing()
}
</script>

<template>
  <Popover default-open @update:open="open => open || stopEditing()">
    <PopoverTrigger as-child>
      <Button
        type="button"
        variant="ghost"
        :aria-invalid="cell.status === 'invalid'"
        :class="
          cellTriggerClass({
            status: cell.status,
            isFocused: true,
            isSelected,
            isEmpty: cell.status === 'empty',
          })
        "
      >
        <span class="flex-1 truncate">{{ text }}</span>
        <span v-if="required" class="sr-only">Required</span>
      </Button>
    </PopoverTrigger>
    <PopoverContent
      data-grid-cell-editor
      align="start"
      class="w-(--reka-popover-trigger-width) min-w-48 p-0"
    >
      <Command :model-value="cell.value ?? ''">
        <CommandInput
          v-if="searchable"
          role="combobox"
          aria-expanded="true"
          aria-autocomplete="list"
          :aria-controls="listId"
          :aria-label="searchPlaceholder"
          :aria-required="required || undefined"
          :placeholder="searchPlaceholder"
          @vue:mounted="seedSearch"
        />
        <CommandList :id="listId" :aria-label="text">
          <CommandEmpty>No match found.</CommandEmpty>
          <!-- `aria-labelledby`: without a heading, shadcn-vue's group names one that is not there. -->
          <CommandGroup :aria-labelledby="undefined">
            <CommandItem
              v-for="option in options"
              :key="option.value"
              :value="option.value"
              @select="pick(option)"
            >
              <span class="truncate">{{ option.label }}</span>
              <!-- Hides the item's own check. -->
              <span data-slot="command-shortcut" hidden />
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </PopoverContent>
  </Popover>
</template>
