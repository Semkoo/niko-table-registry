<script lang="ts">
  /** Lays out a column's title and actions. */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import { cn } from "#lib/utils.js"
  import { useTableFeature } from "../hooks/use-table-feature.svelte.js"

  let {
    class: className,
    children,
  }: { class?: ClassValue; children?: Snippet } = $props()

  useTableFeature({ enableSorting: true })
</script>

<!-- min-w-0: a narrow column cuts the title off instead of overflowing. -->
<div
  class={cn(
    "group flex w-full min-w-0 items-center justify-between gap-1",
    className,
  )}
>
  {@render children?.()}
</div>
