<script setup lang="ts">
/** Adds empty rows at the end. Nest your own text to replace "Add 5 rows". */
import { Plus } from "@lucide/vue"
import { Button } from "@/components/ui/button"
import { useDataGridContext } from "../lib/use-data-grid-context"

const props = withDefaults(defineProps<{ count?: number }>(), { count: 5 })

const { grid, columnIds } = useDataGridContext()

function add() {
  const [first] = grid.addRows(props.count)
  const [columnId] = columnIds.value
  // The grid scrolls to the active cell, so the new rows come into view.
  if (first && columnId) grid.selectCell({ rowId: first.id, columnId })
}
</script>

<template>
  <Button
    type="button"
    variant="outline"
    :disabled="grid.rows.length >= grid.maxRows"
    @click="add"
  >
    <Plus />
    <slot>{{ count === 1 ? "Add row" : `Add ${count} rows` }}</slot>
  </Button>
</template>
