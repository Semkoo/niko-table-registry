<script setup lang="ts" generic="TData extends RowData">
/**
 * A menu of the table's columns, to show and hide them. Put your own button in
 * the `trigger` slot to replace the default one.
 */
import { computed, useId, type HTMLAttributes } from "vue"
import { Check, ChevronsUpDown, RotateCcw, Settings2 } from "@lucide/vue"
import type { RowData } from "@tanstack/vue-table"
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
import { cn } from "@/lib/utils"
import { columnTitle } from "../lib/column-title"
import type {
  DataTableInstance,
  TableViewMenuEmits,
  TableViewMenuProps,
} from "../types"

const props = defineProps<
  TableViewMenuProps & {
    class?: HTMLAttributes["class"]
    table: DataTableInstance<TData>
  }
>()

const emit = defineEmits<TableViewMenuEmits>()

const listId = useId()
const isLocked = (id: string) => props.lockedColumnIds?.includes(id) ?? false

const columns = computed(() =>
  props.table
    .getAllLeafColumns()
    .filter(
      column =>
        column.accessorFn !== undefined &&
        (column.getCanHide() || isLocked(column.id)),
    ),
)
const visibleIds = computed(() =>
  columns.value.filter(column => column.getIsVisible()).map(({ id }) => id),
)

function toggle(id: string) {
  const column = props.table.getColumn(id)
  if (!column) return
  const isVisible = !column.getIsVisible()
  column.toggleVisibility(isVisible)
  emit("columnVisibilityChange", id, isVisible)
}
</script>

<template>
  <Popover>
    <PopoverTrigger as-child>
      <slot name="trigger">
        <Button
          aria-label="Toggle columns"
          role="combobox"
          variant="outline"
          size="sm"
          :class="cn('ml-auto h-8', props.class)"
        >
          <Settings2 />
          View
          <ChevronsUpDown class="ml-auto opacity-50" />
        </Button>
      </slot>
    </PopoverTrigger>
    <PopoverContent align="end" class="w-fit p-0">
      <!-- The table holds what is on; the list only shows it. -->
      <Command multiple :model-value="visibleIds">
        <CommandInput
          role="combobox"
          aria-expanded="true"
          aria-autocomplete="list"
          :aria-controls="listId"
          aria-label="Search columns..."
          placeholder="Search columns..."
        />
        <CommandList :id="listId" aria-label="Columns">
          <CommandEmpty>No columns found.</CommandEmpty>
          <!-- `aria-labelledby`: without a heading, shadcn-vue's group names one that is not there. -->
          <CommandGroup :aria-labelledby="undefined">
            <CommandItem
              v-for="column in columns"
              :key="column.id"
              :value="column.id"
              :disabled="isLocked(column.id)"
              @select.prevent="toggle(column.id)"
            >
              <span
                :class="
                  cn('truncate', isLocked(column.id) && 'text-muted-foreground')
                "
              >
                {{ columnTitle(column, column.id) }}
              </span>
              <Check
                :class="
                  cn(
                    'ml-auto size-4 shrink-0',
                    isLocked(column.id)
                      ? 'opacity-50'
                      : column.getIsVisible()
                        ? 'opacity-100'
                        : 'opacity-0',
                  )
                "
              />
              <!-- Hides the item's own check. -->
              <span data-slot="command-shortcut" hidden />
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
      <div v-if="onReset" class="-mt-4 border-t">
        <Button
          variant="ghost"
          size="sm"
          class="w-full justify-start gap-2 rounded-none text-muted-foreground"
          @click="onReset()"
        >
          <RotateCcw class="size-4" />
          {{ resetLabel ?? "Reset to defaults" }}
        </Button>
      </div>
    </PopoverContent>
  </Popover>
</template>
