<script setup lang="ts">
/** `GridComboboxCell` without the search box, for a short list. */
import GridComboboxCell from "./GridComboboxCell.vue"
import type { GridOption } from "./grid-option"

defineProps<{
  options: readonly GridOption[]
  placeholder: string
  /** Shown instead of the label of the picked option. */
  displayLabel?: string | null
}>()
</script>

<template>
  <GridComboboxCell
    :options="options"
    :placeholder="placeholder"
    :display-label="displayLabel"
    :searchable="false"
  />
</template>
