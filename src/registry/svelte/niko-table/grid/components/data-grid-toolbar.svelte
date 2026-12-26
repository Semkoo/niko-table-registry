<script lang="ts">
  /** A row for the grid's buttons. */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import { cn } from "#lib/utils.js"

  let {
    class: className,
    children,
  }: { class?: ClassValue; children?: Snippet } = $props()
</script>

<div class={cn("flex flex-wrap items-center gap-2", className)}>
  {@render children?.()}
</div>
