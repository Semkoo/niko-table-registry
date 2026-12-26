<script lang="ts">
  /** What the panel is about. */
  import type { HTMLAttributes } from "svelte/elements"
  import { cn } from "#lib/utils.js"

  let {
    class: className,
    children,
    ...props
  }: HTMLAttributes<HTMLHeadingElement> = $props()
</script>

<h3
  {...props}
  data-slot="aside-title"
  class={cn("text-lg leading-none font-semibold", className)}
>
  {@render children?.()}
</h3>
