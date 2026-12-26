<script lang="ts">
  /** The picture of an empty table. */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import { cn } from "#lib/utils.js"

  let {
    class: className,
    children,
  }: { class?: ClassValue; children?: Snippet } = $props()
</script>

<div class={cn("text-muted-foreground/50", className)}>
  {@render children?.()}
</div>
