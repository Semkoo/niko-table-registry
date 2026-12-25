<script setup lang="ts">
/** A heading for the actions under it. */
import { ContextMenuLabel } from "@/components/ui/context-menu"
import { DropdownMenuLabel } from "@/components/ui/dropdown-menu"
import { useRowMenuSurface } from "../lib/row-menu"

const surface = useRowMenuSurface()
</script>

<template>
  <component :is="surface === 'context' ? ContextMenuLabel : DropdownMenuLabel">
    <slot />
  </component>
</template>
