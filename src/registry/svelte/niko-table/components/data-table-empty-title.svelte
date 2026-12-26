<script lang="ts">
  /** The first line of the message. */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import { cn } from "#lib/utils.js"

  let {
    class: className,
    children,
  }: { class?: ClassValue; children?: Snippet } = $props()
</script>

<p class={cn("font-semibold", className)}>
  {@render children?.()}
</p>
