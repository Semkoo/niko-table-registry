<script setup lang="ts">
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import type { Invoice } from "../invoices-data"

const emit = defineEmits<{ select: [invoice: Invoice] }>()
const invoice = useDataTableRow<Invoice>()
</script>

<template>
  <RowMenuItem @select="emit('select', invoice)">
    Copy invoice link
  </RowMenuItem>
</template>
