<script lang="ts">
  /** The top of the panel: its title and close button. */
  import type { HTMLAttributes } from "svelte/elements"
  import { cn } from "#lib/utils.js"

  let {
    class: className,
    children,
    ...props
  }: HTMLAttributes<HTMLDivElement> = $props()
</script>

<div
  {...props}
  data-slot="aside-header"
  class={cn("flex flex-col gap-2", className)}
>
  {@render children?.()}
</div>
