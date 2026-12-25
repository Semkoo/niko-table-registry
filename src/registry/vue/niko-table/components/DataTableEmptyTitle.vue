<script setup lang="ts">
/** The first line of the message. */
import type { HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"

const props = defineProps<{ class?: HTMLAttributes["class"] }>()
</script>

<template>
  <p :class="cn('font-semibold', props.class)">
    <slot />
  </p>
</template>
