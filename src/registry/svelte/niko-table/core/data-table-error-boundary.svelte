<script lang="ts">
  /**
   * Shows a message instead of a broken page when the table cannot be drawn, or
   * an `$effect` in it throws. An error in a click or another event, or in a
   * promise, goes to your app. Put your own message in the `fallback` snippet.
   */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import CircleAlert from "@lucide/svelte/icons/circle-alert"
  import {
    Alert,
    AlertDescription,
    AlertTitle,
  } from "#lib/components/ui/alert/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import { cn } from "#lib/utils.js"

  let {
    class: className,
    showResetButton = true,
    resetButtonText = "Try Again",
    onError,
    children,
    fallback,
  }: {
    /** For the built-in message. */
    class?: ClassValue
    showResetButton?: boolean
    resetButtonText?: string
    onError?: (error: Error) => void
    children?: Snippet
    fallback?: Snippet<[{ error: Error; reset: () => void }]>
  } = $props()

  const toError = (caught: unknown) =>
    caught instanceof Error ? caught : new Error(String(caught))

  function report(caught: unknown) {
    const error = toError(caught)
    console.error("DataTable Error Boundary caught an error:", error)
    onError?.(error)
  }
</script>

<svelte:boundary onerror={report}>
  {@render children?.()}
  {#snippet failed(caught, reset)}
    {#if fallback}
      {@render fallback({ error: toError(caught), reset })}
    {:else}
      <Alert variant="destructive" class={cn("my-4", className)}>
        <CircleAlert class="h-4 w-4" />
        <AlertTitle>Table Error</AlertTitle>
        <AlertDescription class="mt-2 flex flex-col gap-2">
          <p>
            {toError(caught).message ||
              "Something went wrong while displaying the table."}
          </p>
          {#if showResetButton}
            <Button
              type="button"
              variant="outline"
              size="sm"
              class="mt-2 w-fit"
              onclick={reset}
            >
              {resetButtonText}
            </Button>
          {/if}
        </AlertDescription>
      </Alert>
    {/if}
  {/snippet}
</svelte:boundary>
