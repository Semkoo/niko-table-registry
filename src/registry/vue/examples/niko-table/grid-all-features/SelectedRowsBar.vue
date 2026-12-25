<script setup lang="ts">
/** Shows when rows are ticked, and deletes them. */
import { computed } from "vue"
import { Trash2 } from "@lucide/vue"
import DataTableSelectionBar from "@/components/niko-table/components/DataTableSelectionBar.vue"
import { useDataGridContext } from "@/components/niko-table/grid/lib/use-data-grid-context"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import { Button } from "@/components/ui/button"

const { table } = useDataTable()
const { grid } = useDataGridContext()

// A deleted row stays in the selection: count only the ones there are.
const selectedIds = computed(() => {
  const { rowsById } = table.getCoreRowModel()
  return Object.keys(table.atoms.rowSelection.get()).filter(id => rowsById[id])
})

function deleteRows() {
  grid.removeRows(selectedIds.value)
  table.resetRowSelection()
}
</script>

<template>
  <DataTableSelectionBar
    :selected-count="selectedIds.length"
    @clear="table.resetRowSelection()"
  >
    <Button variant="destructive" size="sm" @click="deleteRows">
      <Trash2 />
      Delete rows
    </Button>
  </DataTableSelectionBar>
</template>
