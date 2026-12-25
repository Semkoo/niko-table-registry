<script setup lang="ts">
/** One action. Listen with `@select`; takes `variant`, `inset` and `disabled`. */
import { ContextMenuItem } from "@/components/ui/context-menu"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { useRowMenuSurface } from "../lib/row-menu"

const surface = useRowMenuSurface()
</script>

<template>
  <component :is="surface === 'context' ? ContextMenuItem : DropdownMenuItem">
    <slot />
  </component>
</template>
