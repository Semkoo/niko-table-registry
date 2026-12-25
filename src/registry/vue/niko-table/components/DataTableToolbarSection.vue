<script setup lang="ts">
/** A row for the table's controls. */
import type { HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"

const props = defineProps<{ class?: HTMLAttributes["class"] }>()
</script>

<template>
  <div
    role="toolbar"
    aria-orientation="horizontal"
    :class="cn('flex w-full flex-wrap items-center gap-2 p-1', props.class)"
  >
    <slot />
  </div>
</template>
