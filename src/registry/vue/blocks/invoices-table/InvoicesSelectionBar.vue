<script setup lang="ts">
/** Actions for the selected invoices. Hidden while none are selected. */
import { computed } from "vue"
import { CheckCheck } from "@lucide/vue"
import DataTableSelectionBar from "@/components/niko-table/components/DataTableSelectionBar.vue"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import { Button } from "@/components/ui/button"
import { canMarkPaid, type Invoice } from "./invoices-data"

const emit = defineEmits<{ markPaid: [invoices: Invoice[]] }>()

const { table } = useDataTable<Invoice>()
const selected = computed(() =>
  table.getFilteredSelectedRowModel().rows.map(row => row.original),
)
const payable = computed(() => selected.value.filter(canMarkPaid))

function markPaid() {
  emit("markPaid", payable.value)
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
      :disabled="payable.length === 0"
      @click="markPaid"
    >
      <CheckCheck class="size-4" aria-hidden="true" />
      Mark as paid
    </Button>
  </DataTableSelectionBar>
</template>
