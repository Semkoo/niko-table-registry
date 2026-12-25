<script setup lang="ts">
/** Actions for the selected customers. Hidden while none are selected. */
import { computed } from "vue"
import { Mail } from "@lucide/vue"
import DataTableSelectionBar from "@/components/niko-table/components/DataTableSelectionBar.vue"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import { Button } from "@/components/ui/button"
import type { Customer } from "./customers-data"

const emit = defineEmits<{ email: [customers: Customer[]] }>()

const { table } = useDataTable<Customer>()
const selected = computed(() =>
  table.getFilteredSelectedRowModel().rows.map(row => row.original),
)

function email() {
  emit("email", selected.value)
  table.resetRowSelection()
}
</script>

<template>
  <DataTableSelectionBar
    :selected-count="selected.length"
    @clear="table.resetRowSelection()"
  >
    <Button type="button" size="sm" variant="outline" @click="email">
      <Mail class="size-4" aria-hidden="true" />
      Email selected
    </Button>
  </DataTableSelectionBar>
</template>
