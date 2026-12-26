<script setup lang="ts" generic="T extends string">
/**
 * A labelled switch in the look of this site (`.nt-switch`). Nest one
 * `SegmentedItem` per choice.
 */
import { provide, type Ref } from "vue"
import { segmentedKey } from "./segmented"

defineProps<{ label: string }>()
const value = defineModel<T>({ required: true })
provide(segmentedKey, value as Ref<string>)
</script>

<template>
  <div class="flex items-center gap-2">
    <span class="w-12 text-sm text-muted-foreground">{{ label }}</span>
    <div class="nt-switch" role="group" :aria-label="label"><slot /></div>
  </div>
</template>
