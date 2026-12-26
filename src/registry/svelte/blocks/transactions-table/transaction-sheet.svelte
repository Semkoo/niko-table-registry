<script lang="ts">
  /** Side panel with one transaction's details. */
  import Check from "@lucide/svelte/icons/check"
  import Copy from "@lucide/svelte/icons/copy"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
  } from "#lib/components/ui/sheet/index.js"
  import TransactionDetail from "./transaction-detail.svelte"
  import type { Transaction } from "./transactions-data.js"
  import {
    amountStyle,
    formatClock,
    formatDay,
    formatMoney,
    formatSigned,
  } from "./transactions-format.js"

  let {
    open = $bindable(),
    transaction,
    isCopied,
    onCopyId,
  }: {
    open: boolean
    transaction?: Transaction
    isCopied: boolean
    onCopyId?: (transaction: Transaction) => void
  } = $props()

  /** On close, to the row's "…" button: the menu that opened this is gone. */
  function focusRow(event: Event) {
    event.preventDefault()
    document
      .querySelector<HTMLElement>(
        `[data-row-id="${transaction?.id}"] [aria-haspopup=menu]`,
      )
      ?.focus({ preventScroll: true })
  }
</script>

<Sheet bind:open>
  <SheetContent
    class="flex w-full flex-col gap-0 sm:max-w-md"
    onCloseAutoFocus={focusRow}
  >
    {#if transaction}
      <SheetHeader class="border-b">
        <SheetTitle>{transaction.description}</SheetTitle>
        <SheetDescription>
          {formatDay(transaction.date)} at
          {formatClock(transaction.date)} UTC
        </SheetDescription>
      </SheetHeader>
      <div class="flex flex-1 flex-col gap-6 overflow-y-auto p-4">
        <p
          class={[
            "text-3xl font-semibold tabular-nums",
            amountStyle(transaction),
          ]}
        >
          {formatSigned(transaction.amount)}
        </p>
        <dl class="divide-y">
          <TransactionDetail label="Transaction ID">
            <span class="font-mono text-xs">{transaction.id}</span>
          </TransactionDetail>
          <TransactionDetail label="Category">
            <Badge variant="secondary">{transaction.category}</Badge>
          </TransactionDetail>
          <TransactionDetail label="Type">
            <span class="capitalize">{transaction.type}</span>
          </TransactionDetail>
          <TransactionDetail label="Status">
            <span class="capitalize">{transaction.status}</span>
          </TransactionDetail>
          <TransactionDetail label="Account">
            {transaction.account}
          </TransactionDetail>
          <TransactionDetail label="Balance after">
            <span class="tabular-nums">{formatMoney(transaction.balance)}</span>
          </TransactionDetail>
        </dl>
        <Button
          type="button"
          variant="outline"
          onclick={() => onCopyId?.(transaction)}
        >
          {#if isCopied}
            <Check />
          {:else}
            <Copy />
          {/if}
          Copy transaction ID
        </Button>
      </div>
    {/if}
  </SheetContent>
</Sheet>
