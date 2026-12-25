<script setup lang="ts">
/** What you can do with an invoice: behind the "…" button and on right-click. */
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import RowMenuSeparator from "@/components/niko-table/components/RowMenuSeparator.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import { canMarkPaid, canVoid, type Invoice } from "./invoices-data"

const emit = defineEmits<{
  markPaid: [invoices: Invoice[]]
  remind: [invoice: Invoice]
  copyLink: [invoice: Invoice]
  void: [invoice: Invoice]
}>()
const invoice = useDataTableRow<Invoice>()
</script>

<template>
  <RowMenuItem
    :disabled="!canMarkPaid(invoice)"
    @select="emit('markPaid', [invoice])"
  >
    Mark as paid
  </RowMenuItem>
  <RowMenuItem
    :disabled="!canMarkPaid(invoice)"
    @select="emit('remind', invoice)"
  >
    Send reminder
  </RowMenuItem>
  <RowMenuItem @select="emit('copyLink', invoice)"
    >Copy invoice link</RowMenuItem
  >
  <RowMenuSeparator />
  <RowMenuItem
    variant="destructive"
    :disabled="!canVoid(invoice)"
    @select="emit('void', invoice)"
  >
    Void invoice
  </RowMenuItem>
</template>
