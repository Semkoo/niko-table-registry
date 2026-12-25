<script setup lang="ts">
/** A line between actions. */
import { ContextMenuSeparator } from "@/components/ui/context-menu"
import { DropdownMenuSeparator } from "@/components/ui/dropdown-menu"
import { useRowMenuSurface } from "../lib/row-menu"

const surface = useRowMenuSurface()
</script>

<template>
  <component
    :is="surface === 'context' ? ContextMenuSeparator : DropdownMenuSeparator"
  />
</template>
