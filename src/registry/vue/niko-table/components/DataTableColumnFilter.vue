<script setup lang="ts">
/** Holds a column's filters in its actions menu. */
import type { HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"

const props = defineProps<{ class?: HTMLAttributes["class"] }>()
</script>

<template>
  <!-- Plain content, not a menu item. -->
  <div v-if="$slots.default" :class="cn('flex items-center', props.class)">
    <slot />
  </div>
</template>
