<script setup lang="ts">
/** What you can do with a shipment: behind the "…" button and on right-click. */
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import type { Shipment } from "./shipments-data"

const emit = defineEmits<{
  copyId: [shipment: Shipment]
  deliver: [shipment: Shipment]
  flag: [shipment: Shipment]
}>()
const shipment = useDataTableRow<Shipment>()
</script>

<template>
  <RowMenuItem @select="emit('copyId', shipment)">Copy tracking ID</RowMenuItem>
  <RowMenuItem
    :disabled="shipment.status === 'delivered'"
    @select="emit('deliver', shipment)"
  >
    Mark delivered
  </RowMenuItem>
  <RowMenuItem
    variant="destructive"
    :disabled="
      shipment.status === 'delivered' || shipment.status === 'exception'
    "
    @select="emit('flag', shipment)"
  >
    Flag exception
  </RowMenuItem>
</template>
