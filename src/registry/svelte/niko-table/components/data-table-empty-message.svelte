<script lang="ts">
  /** Shown when there is no data at all. */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import { cn } from "#lib/utils.js"
  import { useEmptyState } from "../hooks/use-empty-state.svelte.js"

  let {
    class: className,
    children,
  }: { class?: ClassValue; children?: Snippet } = $props()

  const context = useEmptyState()
</script>

{#if !context.isFiltered}
  <div
    class={cn(
      "flex flex-col items-center gap-1 text-center text-muted-foreground",
      className,
    )}
  >
    {@render children?.()}
  </div>
{/if}
