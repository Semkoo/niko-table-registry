<script setup lang="ts">
/**
 * One status: a button to open it, how many invoices, and their total under
 * the Amount column. The cells before Amount are one wide cell.
 */
import { computed } from "vue"
import { ChevronRight } from "@lucide/vue"
import { useDataTableGroupRow } from "@/components/niko-table/lib/grouped-rows"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { TableCell } from "@/components/ui/table"
import type { Invoice, InvoiceStatus } from "./invoices-data"
import { formatMoney, statusStyle } from "./invoices-format"

const group = useDataTableGroupRow<Invoice>()
const status = computed(() => group.groupLabel as InvoiceStatus)

const total = computed(() => formatMoney(group.row.getValue<number>("amount")))
const columnIds = computed(() =>
  group.row.getVisibleCells().map(cell => cell.column.id),
)
/** Where Amount is. It may be hidden: then the first cell is the whole row. */
const amountAt = computed(() => columnIds.value.indexOf("amount"))
const after = computed(() => columnIds.value.length - amountAt.value - 1)
</script>

<template>
  <TableCell :colspan="amountAt === -1 ? columnIds.length : amountAt">
    <div class="flex items-center gap-2">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        :aria-expanded="group.isExpanded"
        :aria-label="`${group.isExpanded ? 'Collapse' : 'Expand'} the ${status} group`"
        @click.stop="group.toggle()"
      >
        <ChevronRight
          :class="[
            'size-3.5 transition-transform',
            group.isExpanded && 'rotate-90',
          ]"
        />
      </Button>
      <Badge variant="outline" :class="['capitalize', statusStyle[status]]">{{
        status
      }}</Badge>
      <span class="text-xs text-muted-foreground">
        · {{ group.count }} {{ group.count === 1 ? "invoice" : "invoices" }}
      </span>
    </div>
  </TableCell>
  <template v-if="amountAt !== -1">
    <TableCell class="text-right font-medium tabular-nums">{{
      total
    }}</TableCell>
    <TableCell v-if="after" :colspan="after" />
  </template>
</template>
