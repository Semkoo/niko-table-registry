<script setup lang="ts">
/** Holds the empty state pieces. `DataTableEmptyBody` puts it in a row. */
import { provide, type HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"
import { emptyStateKey } from "../composables/use-empty-state"

const props = defineProps<{
  class?: HTMLAttributes["class"]
  isFiltered: boolean
}>()

provide(emptyStateKey, {
  get isFiltered() {
    return props.isFiltered
  },
})
</script>

<template>
  <div
    :class="
      cn('flex flex-col items-center justify-center gap-3 py-4', props.class)
    "
  >
    <slot />
  </div>
</template>
