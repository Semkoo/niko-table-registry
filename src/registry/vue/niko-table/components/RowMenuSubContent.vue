<script setup lang="ts">
/** What a `RowMenuSub` opens. */
import { ContextMenuSubContent } from "@/components/ui/context-menu"
import { DropdownMenuSubContent } from "@/components/ui/dropdown-menu"
import { useRowMenuSurface } from "../lib/row-menu"

const surface = useRowMenuSurface()
</script>

<template>
  <component
    :is="surface === 'context' ? ContextMenuSubContent : DropdownMenuSubContent"
  >
    <slot />
  </component>
</template>
