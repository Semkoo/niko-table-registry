<script setup lang="ts">
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import { canVoid, type Invoice } from "../invoices-data"

const emit = defineEmits<{ select: [invoice: Invoice] }>()
const invoice = useDataTableRow<Invoice>()
</script>

<template>
  <RowMenuItem
    variant="destructive"
    :disabled="!canVoid(invoice)"
    @select="emit('select', invoice)"
  >
    Void invoice
  </RowMenuItem>
</template>
