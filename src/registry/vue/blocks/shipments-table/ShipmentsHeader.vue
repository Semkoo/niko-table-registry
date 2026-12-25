<script setup lang="ts">
/** The title, and how all shipments are doing. */
import { computed } from "vue"
import { isToday, type Shipment } from "./shipments-data"

const props = defineProps<{ shipments: Shipment[] }>()

const count = (matches: (shipment: Shipment) => boolean) =>
  props.shipments.filter(matches).length
const inTransit = computed(() =>
  count(
    ({ status }) => status === "in-transit" || status === "out-for-delivery",
  ),
)
const deliveredToday = computed(() =>
  count(({ deliveredAt }) => isToday(deliveredAt)),
)
const exceptions = computed(() => count(({ status }) => status === "exception"))
</script>

<template>
  <div class="flex flex-col gap-0.5">
    <h2 class="text-base font-semibold">Shipments</h2>
    <p class="text-sm text-muted-foreground">
      {{ inTransit }} in transit · {{ deliveredToday }} delivered today ·
      <span :class="exceptions > 0 && 'text-destructive'">
        {{ exceptions }} {{ exceptions === 1 ? "exception" : "exceptions" }}
      </span>
    </p>
  </div>
</template>
