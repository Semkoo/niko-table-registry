<script setup lang="ts">
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import type { Order } from "../orders-data"

const emit = defineEmits<{ select: [order: Order] }>()
const order = useDataTableRow<Order>()
</script>

<template>
  <RowMenuItem
    variant="destructive"
    :disabled="order.payment !== 'paid'"
    @select="emit('select', order)"
  >
    Refund order
  </RowMenuItem>
</template>
