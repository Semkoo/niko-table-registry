<script setup lang="ts">
/** The top of the panel: its title and close button. */
import type { HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"

const props = defineProps<{ class?: HTMLAttributes["class"] }>()
</script>

<template>
  <div data-slot="aside-header" :class="cn('flex flex-col gap-2', props.class)">
    <slot />
  </div>
</template>
