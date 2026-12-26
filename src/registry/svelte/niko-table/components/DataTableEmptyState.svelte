<script lang="ts">
  /** Holds the empty state pieces. `DataTableEmptyBody` puts it in a row. */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import { cn } from "#lib/utils.js"
  import { setEmptyState } from "../hooks/use-empty-state.svelte.js"

  let {
    class: className,
    isFiltered,
    children,
  }: { class?: ClassValue; isFiltered: boolean; children?: Snippet } = $props()

  setEmptyState({
    get isFiltered() {
      return isFiltered
    },
  })
</script>

<div
  class={cn("flex flex-col items-center justify-center gap-3 py-4", className)}
>
  {@render children?.()}
</div>
