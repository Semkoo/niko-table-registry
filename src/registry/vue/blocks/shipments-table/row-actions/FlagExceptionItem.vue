<script setup lang="ts">
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import type { Shipment } from "../shipments-data"

const emit = defineEmits<{ select: [shipment: Shipment] }>()
const shipment = useDataTableRow<Shipment>()
</script>

<template>
  <RowMenuItem
    variant="destructive"
    :disabled="
      shipment.status === 'delivered' || shipment.status === 'exception'
    "
    @select="emit('select', shipment)"
  >
    Flag exception
  </RowMenuItem>
</template>
