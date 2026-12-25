<script setup lang="ts">
/** A menu in the menu: a `RowMenuSubTrigger` and a `RowMenuSubContent`. */
import { ContextMenuSub } from "@/components/ui/context-menu"
import { DropdownMenuSub } from "@/components/ui/dropdown-menu"
import { useRowMenuSurface } from "../lib/row-menu"

const surface = useRowMenuSurface()
</script>

<template>
  <component :is="surface === 'context' ? ContextMenuSub : DropdownMenuSub">
    <slot />
  </component>
</template>
