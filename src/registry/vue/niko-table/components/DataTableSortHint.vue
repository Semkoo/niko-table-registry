<script setup lang="ts">
/** Says that Shift adds a column to the sort. Hidden when it cannot. */
import type { HTMLAttributes } from "vue"
import { Kbd } from "@/components/ui/kbd"
import { cn } from "@/lib/utils"
import { useDataTable } from "../lib/use-data-table"

const props = defineProps<{ class?: HTMLAttributes["class"] }>()
const { table } = useDataTable()
</script>

<template>
  <p
    v-if="table.options.enableMultiSort !== false"
    :class="cn('text-sm text-muted-foreground', props.class)"
  >
    Hold <Kbd>Shift</Kbd> and click a column's sort to sort by more than one
    column.
  </p>
</template>
