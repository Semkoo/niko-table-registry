<script setup lang="ts">
/** Side panel with one customer's details. */
import { useClipboard } from "@vueuse/core"
import { Check, Copy, Mail } from "@lucide/vue"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import CustomerDetail from "./CustomerDetail.vue"
import type { Customer } from "./customers-data"
import { formatDate, initials, money, statusDot } from "./customers-format"

const props = defineProps<{ customer?: Customer }>()
const emit = defineEmits<{ cancelSubscription: [customer: Customer] }>()
const open = defineModel<boolean>("open", { required: true })

const { copy, copied } = useClipboard()

/** On close, to the row's "…" button: the menu that opened this is gone. */
function focusRow(event: Event) {
  event.preventDefault()
  document
    .querySelector<HTMLElement>(
      `[data-row-id="${props.customer?.id}"] [aria-haspopup=menu]`,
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
      <template v-if="customer">
        <SheetHeader class="flex-row items-center gap-3 border-b">
          <Avatar class="size-10">
            <AvatarFallback>{{ initials(customer.name) }}</AvatarFallback>
          </Avatar>
          <div class="flex min-w-0 flex-col">
            <SheetTitle class="truncate">{{ customer.name }}</SheetTitle>
            <SheetDescription class="flex items-center gap-2 capitalize">
              <span
                :class="['size-2 rounded-full', statusDot[customer.status]]"
                aria-hidden="true"
              />
              {{ customer.status }} · {{ customer.plan }} plan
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
                <Badge variant="secondary" class="capitalize">{{
                  customer.plan
                }}</Badge>
              </CustomerDetail>
              <CustomerDetail label="MRR">
                <span v-if="customer.status === 'active'" class="tabular-nums">
                  {{ money.format(customer.mrr) }}
                  ({{ customer.mrrChange >= 0 ? "+" : ""
                  }}{{ customer.mrrChange }}%)
                </span>
                <template v-else>—</template>
              </CustomerDetail>
              <CustomerDetail label="Seats">
                <div class="flex w-36 flex-col items-end gap-1">
                  <span class="tabular-nums">
                    {{ customer.seatsUsed }} of {{ customer.seatsTotal }} used
                  </span>
                  <Progress
                    :model-value="
                      (customer.seatsUsed / customer.seatsTotal) * 100
                    "
                    aria-label="Seats used"
                  />
                </div>
              </CustomerDetail>
              <CustomerDetail label="Customer since">{{
                formatDate(customer.signedUp)
              }}</CustomerDetail>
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
                  {{ customer.id }}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    class="size-6"
                    aria-label="Copy customer ID"
                    @click="copy(customer.id)"
                  >
                    <Check v-if="copied" class="size-3.5" />
                    <Copy v-else class="size-3.5" />
                  </Button>
                </span>
              </CustomerDetail>
              <CustomerDetail label="Email">{{
                customer.email
              }}</CustomerDetail>
              <CustomerDetail label="Region">{{
                customer.region
              }}</CustomerDetail>
            </dl>
          </section>
        </div>

        <SheetFooter class="flex-row justify-between border-t">
          <Button
            type="button"
            variant="outline"
            size="sm"
            :disabled="customer.status === 'churned'"
            @click="emit('cancelSubscription', customer)"
          >
            Cancel subscription
          </Button>
          <Button as="a" size="sm" :href="`mailto:${customer.email}`">
            <Mail class="size-4" aria-hidden="true" />
            Email
          </Button>
        </SheetFooter>
      </template>
    </SheetContent>
  </Sheet>
</template>
