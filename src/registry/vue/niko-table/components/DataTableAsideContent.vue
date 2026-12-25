<script setup lang="ts">
/** The panel. Not in the page while it is closed. */
import type { HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"
import { useDataTableAside } from "../lib/use-data-table-aside"

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes["class"]
    /** A Tailwind width. */
    width?: string
    /** Stays in view while the page scrolls. */
    sticky?: boolean
  }>(),
  { width: "w-1/2" },
)
const { open, side } = useDataTableAside()
</script>

<template>
  <aside
    v-if="open"
    data-slot="aside-content"
    :class="
      cn(
        'shrink-0 animate-in',
        width,
        side === 'left' ? 'slide-in-from-left' : 'slide-in-from-right',
        sticky && 'sticky top-0',
        props.class,
      )
    "
  >
    <slot />
  </aside>
</template>
