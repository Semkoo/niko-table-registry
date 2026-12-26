<script lang="ts">
  /** Side panel with one customer's details. */
  import Check from "@lucide/svelte/icons/check"
  import Copy from "@lucide/svelte/icons/copy"
  import Mail from "@lucide/svelte/icons/mail"
  import { Avatar, AvatarFallback } from "#lib/components/ui/avatar/index.js"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import { Progress } from "#lib/components/ui/progress/index.js"
  import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
  } from "#lib/components/ui/sheet/index.js"
  import CustomerDetail from "./customer-detail.svelte"
  import type { Customer } from "./customers-data.js"
  import { formatDate, initials, money, statusDot } from "./customers-format.js"

  let {
    open = $bindable(),
    customer,
    onCancelSubscription,
  }: {
    open: boolean
    customer?: Customer
    onCancelSubscription?: (customer: Customer) => void
  } = $props()

  let copied = $state(false)
  let copiedTimer: ReturnType<typeof setTimeout>
  async function copyId({ id }: Customer) {
    try {
      await navigator.clipboard.writeText(id)
    } catch {
      return // The browser refused.
    }
    copied = true
    clearTimeout(copiedTimer)
    copiedTimer = setTimeout(() => (copied = false), 1500)
  }
  // When the panel closes, or goes away with the page.
  $effect(() => {
    void open
    return () => {
      clearTimeout(copiedTimer)
      copied = false
    }
  })

  /** On close, to the row's "…" button: the menu that opened this is gone. */
  function focusRow(event: Event) {
    event.preventDefault()
    document
      .querySelector<HTMLElement>(
        `[data-row-id="${customer?.id}"] [aria-haspopup=menu]`,
      )
      ?.focus({ preventScroll: true })
  }
</script>

<Sheet bind:open>
  <SheetContent
    class="flex w-full flex-col gap-0 sm:max-w-md"
    onCloseAutoFocus={focusRow}
  >
    {#if customer}
      <SheetHeader class="flex-row items-center gap-3 border-b">
        <Avatar class="size-10">
          <AvatarFallback>{initials(customer.name)}</AvatarFallback>
        </Avatar>
        <div class="flex min-w-0 flex-col">
          <SheetTitle class="truncate">{customer.name}</SheetTitle>
          <SheetDescription class="flex items-center gap-2 capitalize">
            <span
              class={["size-2 rounded-full", statusDot[customer.status]]}
              aria-hidden="true"
            ></span>
            {customer.status} · {customer.plan} plan
          </SheetDescription>
        </div>
      </SheetHeader>
      <div class="flex flex-1 flex-col gap-6 overflow-y-auto p-4">
        <section class="flex flex-col gap-1">
          <h3
            class="text-xs font-medium tracking-wide text-muted-foreground uppercase"
          >
            Subscription
          </h3>
          <dl class="divide-y">
            <CustomerDetail label="Plan">
              <Badge variant="secondary" class="capitalize">
                {customer.plan}
              </Badge>
            </CustomerDetail>
            <CustomerDetail label="MRR">
              {#if customer.status === "active"}
                <span class="tabular-nums">
                  {money.format(customer.mrr)}
                  ({customer.mrrChange >= 0 ? "+" : ""}{customer.mrrChange}%)
                </span>
              {:else}
                —
              {/if}
            </CustomerDetail>
            <CustomerDetail label="Seats">
              <div class="flex w-36 flex-col items-end gap-1">
                <span class="tabular-nums">
                  {customer.seatsUsed} of {customer.seatsTotal} used
                </span>
                <Progress
                  value={(customer.seatsUsed / customer.seatsTotal) * 100}
                  aria-label="Seats used"
                />
              </div>
            </CustomerDetail>
            <CustomerDetail label="Customer since">
              {formatDate(customer.signedUp)}
            </CustomerDetail>
          </dl>
        </section>
        <section class="flex flex-col gap-1">
          <h3
            class="text-xs font-medium tracking-wide text-muted-foreground uppercase"
          >
            Account
          </h3>
          <dl class="divide-y">
            <CustomerDetail label="Customer ID">
              <span class="flex items-center gap-1 font-mono text-xs">
                {customer.id}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  class="size-6"
                  aria-label="Copy customer ID"
                  onclick={() => copyId(customer)}
                >
                  {#if copied}
                    <Check class="size-3.5" />
                  {:else}
                    <Copy class="size-3.5" />
                  {/if}
                </Button>
              </span>
            </CustomerDetail>
            <CustomerDetail label="Email">{customer.email}</CustomerDetail>
            <CustomerDetail label="Region">{customer.region}</CustomerDetail>
          </dl>
        </section>
      </div>
      <SheetFooter class="flex-row justify-between border-t">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={customer.status === "churned"}
          onclick={() => onCancelSubscription?.(customer)}
        >
          Cancel subscription
        </Button>
        <Button size="sm" href={`mailto:${customer.email}`}>
          <Mail class="size-4" aria-hidden="true" />
          Email
        </Button>
      </SheetFooter>
    {/if}
  </SheetContent>
</Sheet>
