<script setup lang="ts">
/** Actions for the selected members. Hidden while none are selected. */
import { computed } from "vue"
import DataTableSelectionBar from "@/components/niko-table/components/DataTableSelectionBar.vue"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import { Button } from "@/components/ui/button"
import type { Member } from "./team-data"

const emit = defineEmits<{ remove: [members: Member[]] }>()

const { table } = useDataTable<Member>()
const selected = computed(() =>
  table.getFilteredSelectedRowModel().rows.map(row => row.original),
)
// The owner stays.
const removable = computed(() =>
  selected.value.filter(({ role }) => role !== "owner"),
)

function remove() {
  emit("remove", removable.value)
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
      :disabled="removable.length === 0"
      @click="remove"
    >
      Remove selected
    </Button>
  </DataTableSelectionBar>
</template>
