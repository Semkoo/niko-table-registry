<script setup lang="ts">
/**
 * Shows a message instead of a broken page when the table cannot be drawn.
 * Put your own in the `fallback` slot.
 */
import { onErrorCaptured, shallowRef } from "vue"
import { CircleAlert } from "@lucide/vue"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

withDefaults(
  defineProps<{ showResetButton?: boolean; resetButtonText?: string }>(),
  { showResetButton: true, resetButtonText: "Try Again" },
)
const emit = defineEmits<{ error: [error: Error, info: string] }>()
defineSlots<{
  default?: () => unknown
  fallback?: (props: { error: Error; reset: () => void }) => unknown
}>()

const error = shallowRef<Error>()
const reset = () => {
  error.value = undefined
}

// A click, an event or a watcher, such as a request that failed: the table itself
// is fine. A production build names them by number.
const isFromHandler = (info: string) =>
  /event handler|watcher callback|#runtime-[356]$/.test(info)

onErrorCaptured((caught: unknown, _, info) => {
  if (isFromHandler(info)) return
  const found = caught instanceof Error ? caught : new Error(String(caught))
  console.error("DataTable Error Boundary caught an error:", found, info)
  error.value = found
  emit("error", found, info)
  return false
})
</script>

<template>
  <slot v-if="!error" />
  <slot v-else name="fallback" :error="error" :reset="reset">
    <Alert variant="destructive" class="my-4">
      <CircleAlert class="h-4 w-4" />
      <AlertTitle>Table Error</AlertTitle>
      <AlertDescription class="mt-2 flex flex-col gap-2">
        <p>
          {{
            error.message || "Something went wrong while displaying the table."
          }}
        </p>
        <Button
          v-if="showResetButton"
          type="button"
          variant="outline"
          size="sm"
          class="mt-2 w-fit"
          @click="reset"
        >
          {{ resetButtonText }}
        </Button>
      </AlertDescription>
    </Alert>
  </slot>
</template>
