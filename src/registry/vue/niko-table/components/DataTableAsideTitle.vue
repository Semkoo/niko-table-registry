<script setup lang="ts">
/** What the panel is about. */
import type { HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"

const props = defineProps<{ class?: HTMLAttributes["class"] }>()
</script>

<template>
  <h3
    data-slot="aside-title"
    :class="cn('text-lg leading-none font-semibold', props.class)"
  >
    <slot />
  </h3>
</template>
