<script lang="ts">
  /**
   * One menu for a column's actions. Put the `*Options` pieces in it; for a
   * trigger of your own, put them in your own `DropdownMenu`.
   */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import MoreVertical from "@lucide/svelte/icons/ellipsis-vertical"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuLabel,
    DropdownMenuTrigger,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import { cn } from "#lib/utils.js"

  let {
    class: className,
    label = "Column Actions",
    isActive = false,
    align = "end",
    children,
  }: {
    class?: ClassValue
    label?: string
    /** Keeps the button visible: something in the menu is on. */
    isActive?: boolean
    align?: "start" | "center" | "end"
    children?: Snippet
  } = $props()
</script>

<DropdownMenu>
  <DropdownMenuTrigger>
    {#snippet child({ props })}
      <Button
        {...props}
        type="button"
        variant="ghost"
        size="icon"
        class={cn(
          "size-7 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100 dark:text-muted-foreground",
          isActive ? "text-primary opacity-100" : "opacity-0",
          className,
        )}
      >
        <MoreVertical class="size-4" />
        <span class="sr-only">{label}</span>
      </Button>
    {/snippet}
  </DropdownMenuTrigger>
  <DropdownMenuContent {align} class="w-48">
    <DropdownMenuGroup>
      <DropdownMenuLabel class="text-xs font-normal text-muted-foreground">
        {label}
      </DropdownMenuLabel>
    </DropdownMenuGroup>
    {@render children?.()}
  </DropdownMenuContent>
</DropdownMenu>
