<script setup lang="ts">
/** Lays out a column's title and actions. */
import type { HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"
import { useTableFeature } from "../composables/use-table-feature"

defineOptions({ tableFeatures: { enableSorting: true } })

const props = defineProps<{ class?: HTMLAttributes["class"] }>()

useTableFeature()
</script>

<template>
  <!-- min-w-0: a narrow column cuts the title off instead of overflowing. -->
  <div
    :class="
      cn(
        'group flex w-full min-w-0 items-center justify-between gap-1',
        props.class,
      )
    "
  >
    <slot />
  </div>
</template>
