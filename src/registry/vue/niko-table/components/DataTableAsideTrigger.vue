<script setup lang="ts">
/**
 * Opens and closes the panel.
 *
 * @example
 * <DataTableAsideTrigger as-child><Button type="button">Filters</Button></DataTableAsideTrigger>
 */
import { Primitive } from "reka-ui"
import { useDataTableAside } from "../lib/use-data-table-aside"

defineProps<{
  /** Makes your own button the trigger. */
  asChild?: boolean
}>()
const { open } = useDataTableAside()
</script>

<template>
  <Primitive
    as="button"
    :as-child="asChild"
    data-slot="aside-trigger"
    type="button"
    :aria-expanded="open"
    @click="open = !open"
  >
    <slot />
  </Primitive>
</template>
