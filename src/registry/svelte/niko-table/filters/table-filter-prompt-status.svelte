<script lang="ts">
  /** Says what the last request changed, with Undo: a model can misread. */
  import type { ClassValue } from "svelte/elements"
  import Undo2 from "@lucide/svelte/icons/undo-2"
  import { Button } from "#lib/components/ui/button/index.js"
  import { cn } from "#lib/utils.js"
  import { useFilterPromptContext } from "../hooks/use-filter-prompt.svelte.js"

  let { class: className }: { class?: ClassValue } = $props()

  const prompt = useFilterPromptContext()

  const message = $derived.by(() => {
    if (prompt.isAsking) return "Working out the filters…"
    if (!prompt.outcome) return ""
    const { status, added, removed, error } = prompt.outcome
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
    prompt.undo()
    // This button is about to go: keep the keyboard in the prompt.
    prompt.input?.focus()
  }
</script>

<div
  class={cn(
    "flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground",
    className,
  )}
>
  <!-- Always there: a screen reader only reads changes to it. -->
  <p role="status" class="min-w-0 wrap-break-word">{message}</p>
  {#if prompt.canUndo}
    <Button
      type="button"
      variant="ghost"
      size="sm"
      class="-ml-2 h-7 px-2"
      onclick={undoAndReturn}
    >
      <Undo2 class="size-3.5" aria-hidden="true" />
      Undo
    </Button>
  {/if}
</div>
