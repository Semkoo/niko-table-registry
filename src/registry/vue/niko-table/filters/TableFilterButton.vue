<script setup lang="ts">
/**
 * The toolbar button of a filter: dashed, or solid with a clear icon while its
 * filter is on. The default slot shows what is picked, after the title.
 */
import { PlusCircle, XCircle } from "@lucide/vue"
import { Button } from "@/components/ui/button"

defineProps<{ title: string; isActive: boolean }>()
const emit = defineEmits<{ clear: [] }>()

function clearByKey(event: KeyboardEvent) {
  // The icon goes away: keep focus on the filter button.
  ;(event.currentTarget as Element).closest("button")?.focus()
  emit("clear")
}
</script>

<template>
  <Button
    type="button"
    variant="outline"
    size="sm"
    :class="
      isActive
        ? 'h-8 max-w-full border-primary/60 bg-primary/5 dark:border-primary/60 dark:bg-primary/10'
        : 'h-8 border-dashed'
    "
  >
    <div
      v-if="isActive"
      role="button"
      :aria-label="`Clear ${title} filter`"
      tabindex="0"
      class="rounded-sm opacity-70 transition-opacity hover:opacity-100 focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
      @click.stop="emit('clear')"
      @keydown.enter.prevent="clearByKey"
      @keydown.space.prevent="clearByKey"
    >
      <XCircle class="size-4" />
    </div>
    <slot v-else name="icon"><PlusCircle class="size-4" /></slot>
    {{ title }}
    <slot />
  </Button>
</template>
