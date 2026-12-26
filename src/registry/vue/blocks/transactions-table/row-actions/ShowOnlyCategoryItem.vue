<script setup lang="ts">
import { computed } from "vue"
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import type { Transaction } from "../transactions-data"
import { pickedValues } from "../transactions-filters"

const emit = defineEmits<{ select: [transaction: Transaction] }>()
const transaction = useDataTableRow<Transaction>()
const { table } = useDataTable<Transaction>()

const isOnlyCategory = computed(() => {
  const picked = pickedValues(table.atoms.columnFilters.get(), "category")
  return picked.length === 1 && picked[0] === transaction.value.category
})
</script>

<template>
  <RowMenuItem :disabled="isOnlyCategory" @select="emit('select', transaction)">
    Show only {{ transaction.category }}
  </RowMenuItem>
</template>
