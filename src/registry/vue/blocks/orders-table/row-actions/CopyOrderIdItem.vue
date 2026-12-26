<script setup lang="ts">
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import type { Order } from "../orders-data"

const emit = defineEmits<{ select: [order: Order] }>()
const order = useDataTableRow<Order>()
</script>

<template>
  <RowMenuItem @select="emit('select', order)"> Copy order ID </RowMenuItem>
</template>
