<script setup lang="ts">
import { inject } from "vue"
import { segmentedKey } from "./segmented"

defineProps<{ value: string }>()
const picked = inject(segmentedKey)
if (!picked) throw new Error("SegmentedItem must be inside a Segmented")
</script>

<template>
  <button
    type="button"
    :aria-pressed="picked === value"
    @click="picked = value"
  >
    <slot />
  </button>
</template>
