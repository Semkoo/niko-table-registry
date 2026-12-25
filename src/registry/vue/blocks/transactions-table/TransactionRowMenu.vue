<script setup lang="ts">
/** What you can do with a transaction: behind the "…" and on right-click. */
import { computed } from "vue"
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import type { Transaction } from "./transactions-data"
import { pickedValues } from "./transactions-filters"

const emit = defineEmits<{
  view: [transaction: Transaction]
  copyId: [transaction: Transaction]
  onlyCategory: [transaction: Transaction]
}>()
const transaction = useDataTableRow<Transaction>()
const { table } = useDataTable<Transaction>()

const isOnlyCategory = computed(() => {
  const picked = pickedValues(table.atoms.columnFilters.get(), "category")
  return picked.length === 1 && picked[0] === transaction.value.category
})
</script>

<template>
  <RowMenuItem @select="emit('view', transaction)">View details</RowMenuItem>
  <RowMenuItem @select="emit('copyId', transaction)">
    Copy transaction ID
  </RowMenuItem>
  <RowMenuItem
    :disabled="isOnlyCategory"
    @select="emit('onlyCategory', transaction)"
  >
    Show only {{ transaction.category }}
  </RowMenuItem>
</template>
