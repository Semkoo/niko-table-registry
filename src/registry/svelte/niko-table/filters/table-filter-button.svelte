<script lang="ts">
  /**
   * The toolbar button of a filter: dashed, or solid with a clear icon while
   * its filter is on. The children show what is picked, after the title.
   */
  import type { ComponentProps, Snippet } from "svelte"
  import CirclePlus from "@lucide/svelte/icons/circle-plus"
  import CircleX from "@lucide/svelte/icons/circle-x"
  import { Button } from "#lib/components/ui/button/index.js"
  import { cn } from "#lib/utils.js"

  let {
    class: className,
    title,
    isActive,
    onClear,
    icon,
    variant = "outline",
    size = "sm",
    children,
    ...props
  }: Omit<ComponentProps<typeof Button>, "title"> & {
    title: string
    isActive: boolean
    onClear: () => void
    /** In place of the plus, while the filter is off. */
    icon?: Snippet
  } = $props()

  function clearByKey(event: KeyboardEvent) {
    if (event.key !== "Enter" && event.key !== " ") return
    event.preventDefault()
    // Not to the button around it, which would open.
    event.stopPropagation()
    // The icon goes away: keep focus on the filter button.
    ;(event.currentTarget as Element).closest("button")?.focus()
    onClear()
  }
</script>

<Button
  {...props}
  type="button"
  {variant}
  {size}
  class={cn(
    size === "sm" && "h-8",
    isActive
      ? "max-w-full border-primary/60 bg-primary/5 dark:border-primary/60 dark:bg-primary/10"
      : "border-dashed",
    className,
  )}
>
  {#if isActive}
    <div
      role="button"
      aria-label={`Clear ${title} filter`}
      tabindex="0"
      class="rounded-sm opacity-70 transition-opacity hover:opacity-100 focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
      onclick={event => {
        event.stopPropagation()
        onClear()
      }}
      onkeydown={clearByKey}
    >
      <CircleX class="size-4" />
    </div>
  {:else if icon}
    {@render icon()}
  {:else}
    <CirclePlus class="size-4" />
  {/if}
  {title}
  {@render children?.()}
</Button>
