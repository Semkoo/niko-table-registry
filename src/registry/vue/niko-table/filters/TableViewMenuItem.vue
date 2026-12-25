<script setup lang="ts" generic="TData extends RowData">
/** A column in the view menu, with a check when it shows. */
import { Check } from "@lucide/vue"
import type { RowData } from "@tanstack/vue-table"
import { CommandItem } from "@/components/ui/command"
import { cn } from "@/lib/utils"
import { columnTitle } from "../lib/column-title"
import type { DataTableColumn } from "../types"

defineProps<{ column: DataTableColumn<TData>; isLocked: boolean }>()
const emit = defineEmits<{ toggle: [] }>()
</script>

<template>
  <CommandItem
    :value="column.id"
    :disabled="isLocked"
    @select.prevent="emit('toggle')"
  >
    <span :class="cn('truncate', isLocked && 'text-muted-foreground')">
      {{ columnTitle(column, column.id) }}
    </span>
    <Check
      :class="
        cn(
          'ml-auto size-4 shrink-0',
          isLocked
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
</template>
