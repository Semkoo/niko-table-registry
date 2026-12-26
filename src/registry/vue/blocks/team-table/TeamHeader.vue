<script setup lang="ts">
/** The title, and how many people are in or invited. Buttons go in the slot. */
import { computed } from "vue"
import type { Member } from "./team-data"

const props = defineProps<{ members: Member[] }>()

const pending = computed(
  () => props.members.filter(({ status }) => status === "invited").length,
)
const joined = computed(() => props.members.length - pending.value)
</script>

<template>
  <div class="flex flex-wrap items-start justify-between gap-3">
    <div class="flex flex-col gap-0.5">
      <h2 class="text-base font-semibold">Members</h2>
      <p class="text-sm text-muted-foreground">
        {{ joined }} {{ joined === 1 ? "member" : "members" }} ·
        <span :class="pending > 0 && 'text-warning'">
          {{ pending }} pending {{ pending === 1 ? "invite" : "invites" }}
        </span>
      </p>
    </div>
    <slot />
  </div>
</template>
