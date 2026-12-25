<script setup lang="ts">
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import type { Customer } from "../customers-data"

const emit = defineEmits<{ select: [customer: Customer] }>()
const customer = useDataTableRow<Customer>()
</script>

<template>
  <RowMenuItem @select="emit('select', customer)"> View customer </RowMenuItem>
</template>
