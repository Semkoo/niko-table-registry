<script setup lang="ts">
/** Shown when a search or filter left no rows. */
import type { HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"
import { useEmptyState } from "../composables/use-empty-state"

const props = defineProps<{ class?: HTMLAttributes["class"] }>()

const context = useEmptyState()
</script>

<template>
  <div
    v-if="context.isFiltered"
    :class="
      cn(
        'flex flex-col items-center gap-1 text-center text-muted-foreground',
        props.class,
      )
    "
  >
    <slot />
  </div>
</template>
