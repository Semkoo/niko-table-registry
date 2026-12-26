<script lang="ts">
  /** Closes the panel. Text of your own goes inside, beside the icon. */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import X from "@lucide/svelte/icons/x"
  import { cn } from "#lib/utils.js"
  import { useDataTableAside } from "../hooks/use-data-table-aside.svelte.js"

  let {
    class: className,
    showIcon = true,
    children,
  }: { class?: ClassValue; showIcon?: boolean; children?: Snippet } = $props()

  const aside = useDataTableAside()
</script>

<button
  data-slot="aside-close"
  type="button"
  class={cn(
    "rounded-xs opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none",
    className,
  )}
  onclick={() => (aside.open = false)}
>
  {#if showIcon}<X class="size-4" aria-hidden="true" />{/if}
  {#if children}
    {@render children()}
  {:else}
    <span class="sr-only">Close</span>
  {/if}
</button>
