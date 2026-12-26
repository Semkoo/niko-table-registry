<script lang="ts">
  /** The second line of the message. */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import { cn } from "#lib/utils.js"

  let {
    class: className,
    children,
  }: { class?: ClassValue; children?: Snippet } = $props()
</script>

<p class={cn("text-sm text-muted-foreground", className)}>
  {@render children?.()}
</p>
