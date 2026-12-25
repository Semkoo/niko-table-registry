<script lang="ts">
  /** Holds a column's filters in its actions menu. */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import { cn } from "#lib/utils.js"

  let {
    class: className,
    children,
  }: { class?: ClassValue; children?: Snippet } = $props()
</script>

{#if children}
  <!-- Plain content, not a menu item. -->
  <div class={cn("flex items-center", className)}>
    {@render children()}
  </div>
{/if}
