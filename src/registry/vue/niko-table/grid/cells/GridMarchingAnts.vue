<script setup lang="ts">
/**
 * A moving dashed outline for a cell of your own, in a box that is `relative`.
 * It stands still for people who ask for less motion.
 */
import { computed } from "vue"
import { usePreferredReducedMotion } from "@vueuse/core"

const motion = usePreferredReducedMotion()
// CSS cannot stop an SVG `<animate>`: leave it out.
const isMoving = computed(() => motion.value !== "reduce")
</script>

<template>
  <svg
    aria-hidden="true"
    class="pointer-events-none absolute inset-0 z-[6] size-full overflow-visible text-primary"
  >
    <rect
      width="100%"
      height="100%"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-dasharray="4 4"
    >
      <animate
        v-if="isMoving"
        attributeName="stroke-dashoffset"
        from="0"
        to="-8"
        dur="0.5s"
        repeatCount="indefinite"
      />
    </rect>
  </svg>
</template>
