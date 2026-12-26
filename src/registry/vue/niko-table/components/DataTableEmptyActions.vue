<script setup lang="ts">
/** Buttons or links under the message. */
import type { HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"

const props = defineProps<{ class?: HTMLAttributes["class"] }>()
</script>

<template>
  <div :class="cn('mt-2 flex gap-2', props.class)">
    <slot />
  </div>
</template>
