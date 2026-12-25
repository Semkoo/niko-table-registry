<script setup lang="ts">
/**
 * Shown until a model is ready: asks before a download, shows its progress and
 * says when none works here. The slot shows with it; use it to say how to
 * connect another model.
 */
import {
  computed,
  nextTick,
  useTemplateRef,
  watch,
  type ComponentPublicInstance,
  type HTMLAttributes,
} from "vue"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"
import { useFilterPromptContext } from "../lib/use-filter-prompt"

const props = defineProps<{ class?: HTMLAttributes["class"] }>()

const { setup, model, progress, setupError, download, cancelDownload, input } =
  useFilterPromptContext()
const isLoading = computed(() => setup.value === "loading")
const percent = computed(() => Math.round(progress.value * 100))
const offer = computed(() =>
  [model.value?.name, model.value?.downloadSize, "one-time download"]
    .filter(Boolean)
    .join(" • "),
)

// The button goes when the model is ready: take its focus to the prompt. This
// runs before the page changes, so the button is still there to ask.
const button = useTemplateRef<ComponentPublicInstance>("button")
watch(setup, async now => {
  if (now !== "ready" || !button.value) return
  if (document.activeElement !== button.value.$el) return
  await nextTick()
  input.value?.focus()
})
</script>

<template>
  <div
    v-if="setup !== 'checking' && setup !== 'ready'"
    :class="
      cn('flex flex-col gap-2 text-sm text-muted-foreground', props.class)
    "
  >
    <p v-if="setupError" role="alert" class="break-words text-destructive">
      {{ setupError }}
    </p>
    <p v-if="setup === 'unavailable'">
      Filtering with words needs an AI model, and this browser or device cannot
      run one.
    </p>
    <template v-else>
      <Progress
        v-if="isLoading"
        :model-value="percent"
        aria-label="Model download progress"
      />
      <div
        :class="
          cn(
            'flex items-center gap-2',
            isLoading ? 'flex-row-reverse justify-between' : 'flex-wrap',
          )
        "
      >
        <!-- One button for both, so it keeps the keyboard focus. -->
        <Button
          ref="button"
          type="button"
          size="sm"
          variant="outline"
          class="text-foreground"
          @click="isLoading ? cancelDownload() : download()"
        >
          {{ isLoading ? "Cancel" : "Download the model" }}
        </Button>
        <p v-if="isLoading" class="min-w-0">
          <span aria-live="polite"
            >{{ model?.name }} is downloading. This happens once.</span
          >
          {{ " " }}
          <span class="tabular-nums">{{ percent }}%</span>
        </p>
        <p v-else class="min-w-0">{{ offer }}</p>
      </div>
    </template>
    <slot />
  </div>
</template>
