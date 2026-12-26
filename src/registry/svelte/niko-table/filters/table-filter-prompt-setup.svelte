<script lang="ts">
  /**
   * Shown until a model is ready: asks before a download, shows its progress and
   * says when none works here. The children show with it; use them to say how to
   * connect another model.
   */
  import { tick, untrack, type Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import { Button } from "#lib/components/ui/button/index.js"
  import { Progress } from "#lib/components/ui/progress/index.js"
  import { cn } from "#lib/utils.js"
  import { useFilterPromptContext } from "../hooks/use-filter-prompt.svelte.js"

  let {
    class: className,
    children,
  }: { class?: ClassValue; children?: Snippet } = $props()

  const prompt = useFilterPromptContext()
  const isLoading = $derived(prompt.setup === "loading")
  const percent = $derived(Math.round(prompt.progress * 100))
  const offer = $derived(
    [prompt.model?.name, prompt.model?.downloadSize, "one-time download"]
      .filter(Boolean)
      .join(" • "),
  )

  let button = $state<HTMLElement | null>(null)
  /** For a screen reader: how a download goes that the user started. */
  let news = $state("")

  function followSetup() {
    if (isLoading) news = `Downloading ${prompt.model?.name}.`
    else if (prompt.setup === "ready" && news)
      news = `${prompt.model?.name} is ready.`
    else news = ""
    // The button goes when the model is ready: take its focus to the prompt.
    // This runs before the page changes, so the button is still there to ask.
    if (prompt.setup !== "ready" || !button) return
    if (document.activeElement === button)
      void tick().then(() => prompt.input?.focus())
  }
  $effect.pre(() => {
    void prompt.setup
    untrack(followSetup)
  })
</script>

<!-- Always there: a screen reader only reads changes to it. -->
<p class="sr-only" aria-live="polite">{news}</p>
{#if prompt.setup !== "checking" && prompt.setup !== "ready"}
  <div
    class={cn("flex flex-col gap-2 text-sm text-muted-foreground", className)}
  >
    {#if prompt.setupError}
      <p role="alert" class="wrap-break-word text-destructive">
        {prompt.setupError}
      </p>
    {/if}
    {#if prompt.setup === "unavailable"}
      <p>
        Filtering with words needs an AI model, and this browser or device
        cannot run one.
      </p>
    {:else}
      {#if isLoading}
        <Progress value={percent} aria-label="Model download progress" />
      {/if}
      <div
        class={cn(
          "flex items-center gap-2",
          isLoading ? "flex-row-reverse justify-between" : "flex-wrap",
        )}
      >
        <!-- One button for both, so it keeps the keyboard focus. -->
        <Button
          bind:ref={button}
          type="button"
          size="sm"
          variant="outline"
          class="text-foreground"
          onclick={() =>
            isLoading ? prompt.cancelDownload() : prompt.download()}
        >
          {isLoading ? "Cancel" : "Download the model"}
        </Button>
        {#if isLoading}
          <p class="min-w-0">
            {prompt.model?.name} is downloading. This happens once.
            <span class="tabular-nums">{percent}%</span>
          </p>
        {:else}
          <p class="min-w-0">{offer}</p>
        {/if}
      </div>
    {/if}
    {@render children?.()}
  </div>
{/if}
