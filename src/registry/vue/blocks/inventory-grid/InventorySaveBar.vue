<script setup lang="ts">
/** Save or discard. Hidden while everything is saved. */
import { Loader2 } from "@lucide/vue"
import { Button } from "@/components/ui/button"

defineProps<{ unsaved: number; invalid: number; isSaving: boolean }>()
const emit = defineEmits<{ save: []; discard: [] }>()
</script>

<template>
  <div
    v-if="unsaved > 0"
    class="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2"
  >
    <span class="text-sm font-medium tabular-nums">
      {{ unsaved }} unsaved {{ unsaved === 1 ? "change" : "changes" }}
    </span>
    <span v-if="invalid > 0" class="text-sm text-destructive">
      Fix {{ invalid }} invalid {{ invalid === 1 ? "cell" : "cells" }} to save
    </span>
    <div class="ml-auto flex gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        :disabled="isSaving"
        @click="emit('discard')"
      >
        Discard
      </Button>
      <Button
        type="button"
        size="sm"
        :disabled="isSaving || invalid > 0"
        @click="emit('save')"
      >
        <Loader2 v-if="isSaving" class="size-4 animate-spin" />
        Save
      </Button>
    </div>
  </div>
</template>
