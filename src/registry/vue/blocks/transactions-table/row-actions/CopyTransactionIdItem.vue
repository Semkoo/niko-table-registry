<script setup lang="ts">
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import type { Transaction } from "../transactions-data"

const emit = defineEmits<{ select: [transaction: Transaction] }>()
const transaction = useDataTableRow<Transaction>()
</script>

<template>
  <RowMenuItem @select="emit('select', transaction)">
    Copy transaction ID
  </RowMenuItem>
</template>
