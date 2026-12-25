<script lang="ts">
  /** A line under the title. */
  import type { HTMLAttributes } from "svelte/elements"
  import { cn } from "#lib/utils.js"

  let {
    class: className,
    children,
    ...props
  }: HTMLAttributes<HTMLParagraphElement> = $props()
</script>

<p
  {...props}
  data-slot="aside-description"
  class={cn("text-sm text-muted-foreground", className)}
>
  {@render children?.()}
</p>
