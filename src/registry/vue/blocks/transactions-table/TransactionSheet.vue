<script setup lang="ts">
/** Side panel with one transaction's details. */
import { Check, Copy } from "@lucide/vue"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import TransactionDetail from "./TransactionDetail.vue"
import type { Transaction } from "./transactions-data"
import {
  amountStyle,
  formatClock,
  formatDay,
  formatMoney,
  formatSigned,
} from "./transactions-format"

const props = defineProps<{ transaction?: Transaction; isCopied: boolean }>()
const emit = defineEmits<{ copyId: [transaction: Transaction] }>()
const open = defineModel<boolean>("open", { required: true })

/** On close, to the row's "…" button: the menu that opened this is gone. */
function focusRow(event: Event) {
  event.preventDefault()
  document
    .querySelector<HTMLElement>(
      `[data-row-id="${props.transaction?.id}"] [aria-haspopup=menu]`,
    )
    ?.focus({ preventScroll: true })
}
</script>

<template>
  <Sheet v-model:open="open">
    <SheetContent
      class="flex w-full flex-col gap-0 sm:max-w-md"
      @close-auto-focus="focusRow"
    >
      <template v-if="transaction">
        <SheetHeader class="border-b">
          <SheetTitle>{{ transaction.description }}</SheetTitle>
          <SheetDescription>
            {{ formatDay(transaction.date) }} at
            {{ formatClock(transaction.date) }} UTC
          </SheetDescription>
        </SheetHeader>
        <div class="flex flex-1 flex-col gap-6 overflow-y-auto p-4">
          <p
            :class="[
              'text-3xl font-semibold tabular-nums',
              amountStyle(transaction),
            ]"
          >
            {{ formatSigned(transaction.amount) }}
          </p>
          <dl class="divide-y">
            <TransactionDetail label="Transaction ID">
              <span class="font-mono text-xs">{{ transaction.id }}</span>
            </TransactionDetail>
            <TransactionDetail label="Category">
              <Badge variant="secondary">{{ transaction.category }}</Badge>
            </TransactionDetail>
            <TransactionDetail label="Type">
              <span class="capitalize">{{ transaction.type }}</span>
            </TransactionDetail>
            <TransactionDetail label="Status">
              <span class="capitalize">{{ transaction.status }}</span>
            </TransactionDetail>
            <TransactionDetail label="Account">{{
              transaction.account
            }}</TransactionDetail>
            <TransactionDetail label="Balance after">
              <span class="tabular-nums">{{
                formatMoney(transaction.balance)
              }}</span>
            </TransactionDetail>
          </dl>
          <Button
            type="button"
            variant="outline"
            @click="emit('copyId', transaction)"
          >
            <Check v-if="isCopied" />
            <Copy v-else />
            Copy transaction ID
          </Button>
        </div>
      </template>
    </SheetContent>
  </Sheet>
</template>
