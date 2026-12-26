<script setup lang="ts">
/**
 * One menu for a column's actions. Put the `*Options` pieces in it; for a
 * trigger of your own, put them in your own `DropdownMenu`.
 */
import type { HTMLAttributes } from "vue"
import { MoreVertical } from "@lucide/vue"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes["class"]
    label?: string
    /** Keeps the button visible: something in the menu is on. */
    isActive?: boolean
    align?: "start" | "center" | "end"
  }>(),
  { label: "Column Actions", align: "end" },
)
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        :class="
          cn(
            'size-7 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100 dark:text-muted-foreground',
            isActive ? 'text-primary opacity-100' : 'opacity-0',
            props.class,
          )
        "
      >
        <MoreVertical class="size-4" />
        <span class="sr-only">{{ label }}</span>
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent :align="align" class="w-48">
      <DropdownMenuGroup>
        <DropdownMenuLabel class="text-xs font-normal text-muted-foreground">
          {{ label }}
        </DropdownMenuLabel>
      </DropdownMenuGroup>
      <slot />
    </DropdownMenuContent>
  </DropdownMenu>
</template>
