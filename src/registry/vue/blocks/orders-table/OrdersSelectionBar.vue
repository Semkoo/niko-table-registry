<script setup lang="ts">
/** Actions for the selected orders. Hidden while none are selected. */
import { computed } from "vue"
import { PackageCheck } from "@lucide/vue"
import DataTableSelectionBar from "@/components/niko-table/components/DataTableSelectionBar.vue"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import { Button } from "@/components/ui/button"
import type { Order } from "./orders-data"
import { canShip } from "./orders-format"

const emit = defineEmits<{ ship: [orders: Order[]] }>()

const { table } = useDataTable<Order>()
const selected = computed(() =>
  table.getFilteredSelectedRowModel().rows.map(row => row.original),
)
const shippable = computed(() => selected.value.filter(canShip))

function ship() {
  emit("ship", shippable.value)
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
      :disabled="shippable.length === 0"
      @click="ship"
    >
      <PackageCheck class="size-4" aria-hidden="true" />
      Mark {{ shippable.length }} as shipped
    </Button>
  </DataTableSelectionBar>
</template>
