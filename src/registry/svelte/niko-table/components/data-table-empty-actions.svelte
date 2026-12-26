<script lang="ts">
  /** Buttons or links under the message. */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import { cn } from "#lib/utils.js"

  let {
    class: className,
    children,
  }: { class?: ClassValue; children?: Snippet } = $props()
</script>

<div class={cn("mt-2 flex gap-2", className)}>
  {@render children?.()}
</div>
