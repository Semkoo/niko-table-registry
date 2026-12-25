<script setup lang="ts">
/** What you can do with a customer: behind the "…" button and on right-click. */
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import RowMenuSeparator from "@/components/niko-table/components/RowMenuSeparator.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import type { Customer } from "./customers-data"

const emit = defineEmits<{
  view: [customer: Customer]
  copyEmail: [customer: Customer]
  cancelSubscription: [customer: Customer]
}>()
const customer = useDataTableRow<Customer>()
</script>

<template>
  <RowMenuItem @select="emit('view', customer)">View customer</RowMenuItem>
  <RowMenuItem @select="emit('copyEmail', customer)">Copy email</RowMenuItem>
  <RowMenuSeparator />
  <RowMenuItem
    variant="destructive"
    :disabled="customer.status === 'churned'"
    @select="emit('cancelSubscription', customer)"
  >
    Cancel subscription
  </RowMenuItem>
</template>
