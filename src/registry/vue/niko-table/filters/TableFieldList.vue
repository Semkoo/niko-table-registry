<script setup lang="ts" generic="TData extends RowData">
/** A searchable list of columns, to pick one from. */
import { useId } from "vue"
import { Check } from "@lucide/vue"
import type { RowData } from "@tanstack/vue-table"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { columnTitle } from "../lib/column-title"
import type { DataTableColumn } from "../types"

defineProps<{
  columns: DataTableColumn<TData>[]
  /** The column with the check mark. */
  selectedId?: string
}>()
const emit = defineEmits<{ select: [column: DataTableColumn<TData>] }>()
const listId = useId()
</script>

<template>
  <Command :model-value="selectedId">
    <CommandInput
      role="combobox"
      aria-expanded="true"
      aria-autocomplete="list"
      :aria-controls="listId"
      aria-label="Search fields..."
      placeholder="Search fields..."
    />
    <CommandList :id="listId" aria-label="Fields">
      <CommandEmpty>No fields found.</CommandEmpty>
      <!-- `aria-labelledby`: without a heading, shadcn-vue's group names one that is not there. -->
      <CommandGroup :aria-labelledby="undefined">
        <CommandItem
          v-for="column in columns"
          :key="column.id"
          :value="column.id"
          @select.prevent="emit('select', column)"
        >
          <component
            :is="column.columnDef.meta?.icon"
            v-if="column.columnDef.meta?.icon"
          />
          <span class="truncate">{{ columnTitle(column, column.id) }}</span>
          <Check v-if="column.id === selectedId" class="ml-auto" />
          <!-- Hides the item's own check. -->
          <span data-slot="command-shortcut" hidden />
        </CommandItem>
      </CommandGroup>
    </CommandList>
  </Command>
</template>
