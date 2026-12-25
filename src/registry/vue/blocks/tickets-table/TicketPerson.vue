<script setup lang="ts">
/** Initials and a name. */
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { initials } from "./tickets-format"

defineProps<{ name: string }>()
</script>

<template>
  <span class="flex items-center gap-2">
    <Avatar class="size-6">
      <AvatarFallback class="text-[10px]">{{ initials(name) }}</AvatarFallback>
    </Avatar>
    <span class="truncate">{{ name }}</span>
  </span>
</template>
