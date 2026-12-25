<script setup lang="ts">
/** What an open row shows: what was bought, and where it goes. */
import { channelLabels, type Order } from "./orders-data"
import { money } from "./orders-format"

defineProps<{ order: Order }>()
</script>

<template>
  <div
    class="grid gap-6 bg-muted/30 px-4 py-4 text-sm md:grid-cols-[1fr_16rem] md:pl-14"
  >
    <div class="flex flex-col gap-2">
      <h4
        class="text-xs font-medium tracking-wide text-muted-foreground uppercase"
      >
        Items
      </h4>
      <ul class="divide-y rounded-md border bg-background">
        <li
          v-for="item in order.items"
          :key="item.sku"
          class="flex items-center justify-between gap-4 px-3 py-2"
        >
          <div class="flex min-w-0 flex-col">
            <span class="truncate">{{ item.product }}</span>
            <span class="font-mono text-xs text-muted-foreground">{{
              item.sku
            }}</span>
          </div>
          <span class="shrink-0 text-muted-foreground tabular-nums">
            {{ item.quantity }} × {{ money.format(item.unitPrice) }}
          </span>
          <span class="w-20 shrink-0 text-right font-medium tabular-nums">
            {{ money.format(item.quantity * item.unitPrice) }}
          </span>
        </li>
      </ul>
    </div>
    <div class="flex flex-col gap-4">
      <dl class="flex flex-col gap-1">
        <div class="flex justify-between gap-6">
          <dt class="text-muted-foreground">Subtotal</dt>
          <dd class="tabular-nums">{{ money.format(order.subtotal) }}</dd>
        </div>
        <div class="flex justify-between gap-6">
          <dt class="text-muted-foreground">Shipping</dt>
          <dd class="tabular-nums">
            {{ order.shipping === 0 ? "Free" : money.format(order.shipping) }}
          </dd>
        </div>
        <div class="flex justify-between gap-6">
          <dt class="text-muted-foreground">Tax</dt>
          <dd class="tabular-nums">{{ money.format(order.tax) }}</dd>
        </div>
        <div class="mt-1 flex justify-between gap-6 border-t pt-2 font-medium">
          <dt>Total</dt>
          <dd class="tabular-nums">{{ money.format(order.total) }}</dd>
        </div>
      </dl>
      <dl class="flex flex-col gap-1">
        <div class="flex justify-between gap-6">
          <dt class="text-muted-foreground">Ships to</dt>
          <dd>{{ order.city }}</dd>
        </div>
        <div class="flex justify-between gap-6">
          <dt class="text-muted-foreground">Channel</dt>
          <dd>{{ channelLabels[order.channel] }}</dd>
        </div>
        <div class="flex justify-between gap-6">
          <dt class="text-muted-foreground">Contact</dt>
          <dd>{{ order.email }}</dd>
        </div>
      </dl>
    </div>
  </div>
</template>
