<script setup lang="ts">
/** Says what the last request changed, with Undo: a model can misread. */
import { computed, type HTMLAttributes } from "vue"
import { Undo2 } from "@lucide/vue"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useFilterPromptContext } from "../lib/use-filter-prompt"

const props = defineProps<{ class?: HTMLAttributes["class"] }>()

const { isAsking, outcome, canUndo, undo, input } = useFilterPromptContext()

const message = computed(() => {
  if (isAsking.value) return "Working out the filters…"
  if (!outcome.value) return ""
  const { status, added, removed, error } = outcome.value
  switch (status) {
    case "applied":
      return (
        [
          added.length && `Added: ${added.join("; ")}.`,
          removed.length && `Removed: ${removed.join("; ")}.`,
        ]
          .filter(Boolean)
          .join(" ") || "Changed how the filters combine."
      )
    case "unchanged":
      return "The filters already do that."
    case "not-understood":
      return "Could not turn that into a filter. Try naming a column and a value."
    default:
      return `Something went wrong: ${error}`
  }
})

function undoAndReturn() {
  undo()
  // This button is about to go: keep the keyboard in the prompt.
  input.value?.focus()
}
</script>

<template>
  <div
    :class="
      cn(
        'flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground',
        props.class,
      )
    "
  >
    <!-- Always there: a screen reader only reads changes to it. -->
    <p role="status" class="min-w-0 break-words">{{ message }}</p>
    <Button
      v-if="canUndo"
      type="button"
      variant="ghost"
      size="sm"
      class="-ml-2 h-7 px-2"
      @click="undoAndReturn"
    >
      <Undo2 class="size-3.5" aria-hidden="true" />
      Undo
    </Button>
  </div>
</template>
