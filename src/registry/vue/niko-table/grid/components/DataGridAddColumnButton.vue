<script setup lang="ts">
/**
 * Adds a column at the end and asks for its name. Needs `DataGridColumns`. Nest
 * your own text to replace "Add column".
 */
import { Columns3 } from "@lucide/vue"
import { Button } from "@/components/ui/button"
import { useDataGridColumns } from "../lib/use-data-grid-columns"

const { columns, renameTarget } = useDataGridColumns()
</script>

<template>
  <Button
    type="button"
    variant="outline"
    @click="renameTarget = columns.addColumn().id"
  >
    <Columns3 />
    <slot>Add column</slot>
  </Button>
</template>
