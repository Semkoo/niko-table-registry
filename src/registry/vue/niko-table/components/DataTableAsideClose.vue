<script setup lang="ts">
/** Closes the panel. Text of your own goes in the slot, beside the icon. */
import type { HTMLAttributes } from "vue"
import { X } from "@lucide/vue"
import { cn } from "@/lib/utils"
import { useDataTableAside } from "../lib/use-data-table-aside"

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes["class"]; showIcon?: boolean }>(),
  { showIcon: true },
)
const { setOpen } = useDataTableAside()
</script>

<template>
  <button
    data-slot="aside-close"
    type="button"
    :class="
      cn(
        'rounded-xs opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none',
        props.class,
      )
    "
    @click="setOpen(false)"
  >
    <X v-if="showIcon" class="size-4" aria-hidden="true" />
    <slot><span class="sr-only">Close</span></slot>
  </button>
</template>
