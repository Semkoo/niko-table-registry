<script setup lang="ts">
/** The button a row of `TableDndList` is dragged by. */
import { inject } from "vue"
import { Grip } from "@lucide/vue"
import { Button } from "@/components/ui/button"
import { dndHandleKey } from "../lib/dnd-list"

const setHandle = inject(dndHandleKey)
</script>

<template>
  <!-- `touch-none`: a finger on the handle drags the row, not the page. -->
  <Button
    :ref="setHandle"
    type="button"
    aria-label="Reorder"
    variant="outline"
    size="icon"
    class="size-8 shrink-0 cursor-grab touch-none rounded"
  >
    <slot><Grip /></slot>
  </Button>
</template>
