<script setup lang="ts">
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import type { Order } from "../orders-data"
import { canShip } from "../orders-format"

const emit = defineEmits<{ select: [order: Order] }>()
const order = useDataTableRow<Order>()
</script>

<template>
  <RowMenuItem :disabled="!canShip(order)" @select="emit('select', order)">
    Mark as shipped
  </RowMenuItem>
</template>
