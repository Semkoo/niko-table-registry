<script lang="ts">
  /** A row for the table's controls. */
  import type { HTMLAttributes } from "svelte/elements"
  import { cn } from "#lib/utils.js"

  let {
    class: className,
    children,
    ...rest
  }: HTMLAttributes<HTMLDivElement> = $props()
</script>

<div
  role="toolbar"
  aria-orientation="horizontal"
  class={cn("flex w-full flex-wrap items-center gap-2 p-1", className)}
  {...rest}
>
  {@render children?.()}
</div>
