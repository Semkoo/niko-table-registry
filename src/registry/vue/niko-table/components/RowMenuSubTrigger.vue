<script setup lang="ts">
/** The item that opens a `RowMenuSub`. */
import { ContextMenuSubTrigger } from "@/components/ui/context-menu"
import { DropdownMenuSubTrigger } from "@/components/ui/dropdown-menu"
import { useRowMenuSurface } from "../lib/row-menu"

const surface = useRowMenuSurface()
</script>

<template>
  <component
    :is="surface === 'context' ? ContextMenuSubTrigger : DropdownMenuSubTrigger"
  >
    <slot />
  </component>
</template>
