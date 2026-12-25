<script setup lang="ts">
/** What you can do with an order: behind the "…" button and on right-click. */
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import RowMenuSeparator from "@/components/niko-table/components/RowMenuSeparator.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import type { Order } from "./orders-data"
import { canShip } from "./orders-format"

const emit = defineEmits<{
  ship: [orders: Order[]]
  copyId: [order: Order]
  refund: [order: Order]
}>()
const order = useDataTableRow<Order>()
</script>

<template>
  <RowMenuItem :disabled="!canShip(order)" @select="emit('ship', [order])">
    Mark as shipped
  </RowMenuItem>
  <RowMenuItem @select="emit('copyId', order)">Copy order ID</RowMenuItem>
  <RowMenuSeparator />
  <RowMenuItem
    variant="destructive"
    :disabled="order.payment !== 'paid'"
    @select="emit('refund', order)"
  >
    Refund order
  </RowMenuItem>
</template>
