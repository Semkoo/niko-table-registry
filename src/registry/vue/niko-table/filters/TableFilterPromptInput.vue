<script setup lang="ts">
/** The text box. Gone when no model works in this browser. */
import {
  computed,
  onUnmounted,
  ref,
  useTemplateRef,
  watchPostEffect,
  type ComponentPublicInstance,
  type HTMLAttributes,
} from "vue"
import { ArrowUp, Sparkles, Square } from "@lucide/vue"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { useFilterPromptContext } from "../lib/use-filter-prompt"

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes["class"]; placeholder?: string }>(),
  { placeholder: "Describe the rows you want, e.g. price under 100" },
)

/** The longest request: more would not fit a small model. */
const MAX_PROMPT_LENGTH = 300

const { setup, ask, isAsking, stop, warmUp, input } = useFilterPromptContext()
const prompt = ref("")
const isReady = computed(() => setup.value === "ready")

const box = useTemplateRef<ComponentPublicInstance>("box")
watchPostEffect(() => (input.value = box.value?.$el))
onUnmounted(() => (input.value = undefined))

async function submit() {
  const asked = prompt.value
  const isApplied = await ask(asked)
  // Keep the text when it did not work, to edit and try again.
  if (isApplied && prompt.value === asked) prompt.value = ""
}

function submitOnEnter(event: KeyboardEvent) {
  // Enter also picks a word in Japanese or Chinese input. Safari reports that
  // one only by its key code.
  if (event.isComposing || event.keyCode === 229) return
  event.preventDefault()
  void submit()
}
</script>

<template>
  <!-- Not a form: a table can sit inside the page's own, and forms cannot nest. -->
  <div
    v-if="setup !== 'unavailable'"
    :class="cn('relative flex w-full items-center', props.class)"
  >
    <Sparkles
      :class="
        cn(
          'pointer-events-none absolute left-3 size-4 text-muted-foreground',
          !isReady && 'opacity-50',
        )
      "
      aria-hidden="true"
    />
    <Input
      ref="box"
      v-model="prompt"
      enterkeyhint="go"
      :placeholder="
        isReady || setup === 'checking'
          ? placeholder
          : 'Needs an AI model first'
      "
      aria-label="Describe the filters you want"
      :maxlength="MAX_PROMPT_LENGTH"
      autocomplete="off"
      :disabled="!isReady"
      class="pr-10 pl-9"
      @keydown.enter="submitOnEnter"
      @focus="warmUp"
    />
    <Button
      v-if="isAsking"
      type="button"
      variant="ghost"
      size="icon"
      aria-label="Stop"
      class="absolute right-1 size-7"
      @click="stop"
    >
      <Square class="size-3 fill-current" aria-hidden="true" />
    </Button>
    <Button
      v-else
      type="button"
      variant="ghost"
      size="icon"
      :disabled="!isReady || !prompt.trim()"
      aria-label="Apply filters"
      class="absolute right-1 size-7"
      @click="submit"
    >
      <ArrowUp class="size-4" aria-hidden="true" />
    </Button>
  </div>
</template>
