<script setup lang="ts">
/** The searchable list of a faceted filter. */
import { useId } from "vue"
import { Check } from "@lucide/vue"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"
import { cn } from "@/lib/utils"
import { useStableList } from "../lib/stable-list"
import type { Option } from "../types"

const props = defineProps<{
  title?: string
  options: Option[]
  selectedValues: Set<string>
  hasFilter?: boolean
  /** Shows "Select one or more" under the list. */
  multiple?: boolean
}>()
const listId = useId()
const picks = useStableList(() => props.selectedValues)
const emit = defineEmits<{ select: [option: Option]; reset: [] }>()
</script>

<template>
  <div>
    <!-- The table holds the picks; the list only shows them. -->
    <Command multiple :model-value="picks" class="h-auto">
      <CommandInput
        role="combobox"
        aria-expanded="true"
        aria-autocomplete="list"
        :aria-controls="listId"
        :aria-label="title"
        :placeholder="title"
        class="pl-2"
      />
      <CommandList :id="listId" class="max-h-full" :aria-label="title">
        <CommandEmpty>No results found.</CommandEmpty>
        <!-- `aria-labelledby`: without a heading, shadcn-vue's group names one that is not there. -->
        <CommandGroup
          :aria-labelledby="undefined"
          class="max-h-75 overflow-x-hidden overflow-y-auto"
        >
          <CommandItem
            v-for="option in options"
            :key="option.value"
            :value="option.value"
            @select.prevent="emit('select', option)"
          >
            <div
              :class="
                cn(
                  'mr-2 flex size-4 items-center justify-center rounded-sm border border-primary',
                  selectedValues.has(option.value)
                    ? 'bg-primary text-primary-foreground'
                    : 'opacity-50 [&_svg]:invisible',
                )
              "
            >
              <Check class="size-4" />
            </div>
            <component
              :is="option.icon"
              v-if="option.icon"
              class="mr-2 size-4"
            />
            <span class="truncate">{{ option.label }}</span>
            <span
              v-if="option.count !== undefined"
              class="ml-auto font-mono text-xs"
            >
              {{ option.count }}
            </span>
            <!-- Hides the item's own check. -->
            <span data-slot="command-shortcut" hidden />
          </CommandItem>
        </CommandGroup>
        <template v-if="hasFilter">
          <CommandSeparator />
          <CommandGroup :aria-labelledby="undefined">
            <CommandItem
              value="Clear filters"
              class="justify-center text-center"
              @select.prevent="emit('reset')"
            >
              Clear filters
              <span data-slot="command-shortcut" hidden />
            </CommandItem>
          </CommandGroup>
        </template>
      </CommandList>
    </Command>
    <p v-if="multiple" class="border-t px-3 py-2 text-xs text-muted-foreground">
      Select one or more.
    </p>
  </div>
</template>
