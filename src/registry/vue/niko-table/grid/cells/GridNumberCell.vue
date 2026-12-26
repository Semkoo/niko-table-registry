<script setup lang="ts">
/**
 * `GridTextCell` for numbers: on the right, and with the number keys on a phone.
 * Your `resolveCell` says what a number is.
 */
import type { ResolveCell } from "../lib/use-grid-cell"
import GridTextCell from "./GridTextCell.vue"

defineProps<{
  /** Turns the typed text into a cell. */
  resolveCell: ResolveCell
  placeholder?: string
  /** How a valid value is shown, such as `25` as `$25.00`. Editing shows `25`. */
  format?: (raw: string) => string
}>()
</script>

<template>
  <GridTextCell
    :resolve-cell="resolveCell"
    :placeholder="placeholder"
    :format="format"
    align="right"
    inputmode="decimal"
  />
</template>
