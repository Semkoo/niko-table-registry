<script setup lang="ts">
/** Actions that belong together. */
import { ContextMenuGroup } from "@/components/ui/context-menu"
import { DropdownMenuGroup } from "@/components/ui/dropdown-menu"
import { useRowMenuSurface } from "../lib/row-menu"

const surface = useRowMenuSurface()
</script>

<template>
  <component :is="surface === 'context' ? ContextMenuGroup : DropdownMenuGroup">
    <slot />
  </component>
</template>
