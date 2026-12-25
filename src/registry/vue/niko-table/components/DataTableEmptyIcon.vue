<script setup lang="ts">
/** The picture of an empty table. */
import type { HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"

const props = defineProps<{ class?: HTMLAttributes["class"] }>()
</script>

<template>
  <div :class="cn('text-muted-foreground/50', props.class)">
    <slot />
  </div>
</template>
