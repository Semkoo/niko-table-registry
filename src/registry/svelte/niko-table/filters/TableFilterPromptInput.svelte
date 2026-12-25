<script lang="ts">
  /** The text box. Gone when no model works in this browser. */
  import type { ClassValue } from "svelte/elements"
  import ArrowUp from "@lucide/svelte/icons/arrow-up"
  import Sparkles from "@lucide/svelte/icons/sparkles"
  import Square from "@lucide/svelte/icons/square"
  import { Button } from "#lib/components/ui/button/index.js"
  import { Input } from "#lib/components/ui/input/index.js"
  import { cn } from "#lib/utils.js"
  import { useFilterPromptContext } from "../lib/use-filter-prompt.svelte.js"

  let {
    class: className,
    placeholder = "Describe the rows you want, e.g. price under 100",
  }: { class?: ClassValue; placeholder?: string } = $props()

  /** The longest request: more would not fit a small model. */
  const MAX_PROMPT_LENGTH = 300

  const prompt = useFilterPromptContext()
  let text = $state("")
  const isReady = $derived(prompt.setup === "ready")
  const isEmpty = $derived(!prompt.isAsking && !text.trim())

  async function submit() {
    const asked = text
    const isApplied = await prompt.ask(asked)
    // Keep the text when it did not work, to edit and try again.
    if (isApplied && text === asked) text = ""
  }

  function submitOnEnter(event: KeyboardEvent) {
    if (event.key !== "Enter") return
    // Enter also picks a word in Japanese or Chinese input. Safari reports that
    // one only by its key code.
    if (event.isComposing || event.keyCode === 229) return
    event.preventDefault()
    // A key held down would ask again and again.
    if (!event.repeat) void submit()
  }
</script>

{#if prompt.setup !== "unavailable"}
  <!-- Not a form: a table can sit inside the page's own, and forms cannot nest. -->
  <div class={cn("relative flex w-full items-center", className)}>
    <Sparkles
      class={cn(
        "pointer-events-none absolute left-3 size-4 text-muted-foreground",
        !isReady && "opacity-50",
      )}
      aria-hidden="true"
    />
    <Input
      bind:ref={
        () => prompt.input ?? null, el => (prompt.input = el ?? undefined)
      }
      bind:value={text}
      enterkeyhint="go"
      placeholder={isReady || prompt.setup === "checking"
        ? placeholder
        : "Needs an AI model first"}
      aria-label="Describe the filters you want"
      maxlength={MAX_PROMPT_LENGTH}
      autocomplete="off"
      disabled={!isReady}
      class="pr-10 pl-9"
      onkeydown={submitOnEnter}
      onfocus={prompt.warmUp}
    />
    <!-- One button for both, and never `disabled` once a model is ready: it
         would drop the keyboard focus as soon as the box is empty. -->
    <Button
      type="button"
      variant="ghost"
      size="icon"
      disabled={!isReady}
      aria-disabled={isEmpty}
      aria-label={prompt.isAsking ? "Stop" : "Apply filters"}
      class="absolute right-1 size-7 aria-disabled:opacity-50"
      onclick={() => {
        if (prompt.isAsking) prompt.stop()
        else void submit()
      }}
    >
      {#if prompt.isAsking}
        <Square class="size-3 fill-current" aria-hidden="true" />
      {:else}
        <ArrowUp class="size-4" aria-hidden="true" />
      {/if}
    </Button>
  </div>
{/if}
