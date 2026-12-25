<script setup lang="ts">
/** Actions for the selected tickets. Hidden while none are selected. */
import { computed } from "vue"
import DataTableSelectionBar from "@/components/niko-table/components/DataTableSelectionBar.vue"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import { Button } from "@/components/ui/button"
import type { Ticket } from "./tickets-data"

const emit = defineEmits<{
  assignToMe: [tickets: Ticket[]]
  solve: [tickets: Ticket[]]
}>()

const { table } = useDataTable<Ticket>()
const selected = computed(() =>
  table.getFilteredSelectedRowModel().rows.map(row => row.original),
)
const open = computed(() =>
  selected.value.filter(({ status }) => status !== "solved"),
)

function assignToMe() {
  emit("assignToMe", open.value)
  table.resetRowSelection()
}

function solve() {
  emit("solve", open.value)
  table.resetRowSelection()
}
</script>

<template>
  <DataTableSelectionBar
    :selected-count="selected.length"
    @clear="table.resetRowSelection()"
  >
    <Button
      type="button"
      size="sm"
      variant="outline"
      :disabled="open.length === 0"
      @click="assignToMe"
    >
      Assign to me
    </Button>
    <Button
      type="button"
      size="sm"
      variant="outline"
      :disabled="open.length === 0"
      @click="solve"
    >
      Mark solved
    </Button>
  </DataTableSelectionBar>
</template>
