<script setup lang="ts">
/** The title, and what is waiting in the whole inbox. */
import { computed } from "vue"
import { slaState, type Ticket } from "./tickets-data"

const props = defineProps<{ tickets: Ticket[] }>()

const open = computed(() =>
  props.tickets.filter(({ status }) => status !== "solved"),
)
const breached = computed(
  () => open.value.filter(ticket => slaState(ticket) === "breached").length,
)
const unassigned = computed(
  () => open.value.filter(({ assignee }) => !assignee).length,
)
</script>

<template>
  <div class="flex flex-col gap-0.5">
    <h2 class="text-base font-semibold">Support inbox</h2>
    <p class="text-sm text-muted-foreground">
      {{ open.length }} open ·
      <span :class="breached > 0 && 'text-destructive'"
        >{{ breached }} past SLA</span
      >
      · {{ unassigned }} unassigned
    </p>
  </div>
</template>
