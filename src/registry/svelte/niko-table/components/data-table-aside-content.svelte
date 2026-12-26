<script lang="ts">
  /** The panel. Not in the page while it is closed. */
  import type { HTMLAttributes } from "svelte/elements"
  import { cn } from "#lib/utils.js"
  import { useDataTableAside } from "../hooks/use-data-table-aside.svelte.js"

  let {
    class: className,
    width = "w-1/2",
    sticky = false,
    children,
    ...props
  }: HTMLAttributes<HTMLElement> & {
    /** A Tailwind width. */
    width?: string
    /** Stays in view while the page scrolls. */
    sticky?: boolean
  } = $props()

  const aside = useDataTableAside()
</script>

{#if aside.open}
  <aside
    {...props}
    data-slot="aside-content"
    class={cn(
      "shrink-0 animate-in",
      width,
      aside.side === "left" ? "slide-in-from-left" : "slide-in-from-right",
      sticky && "sticky top-0",
      className,
    )}
  >
    {@render children?.()}
  </aside>
{/if}
