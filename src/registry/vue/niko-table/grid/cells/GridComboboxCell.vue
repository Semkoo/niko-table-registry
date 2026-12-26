<script setup lang="ts">
/**
 * A cell with a list to pick from, with a search box. A pasted text that is not
 * in the list stays, in red.
 */
import { useGridCell } from "../lib/use-grid-cell"
import type { GridOption } from "./grid-option"
import { useOptionText } from "./grid-option"
import GridCellDisplay from "./GridCellDisplay.vue"
import GridComboboxEditor from "./GridComboboxEditor.vue"

const props = withDefaults(
  defineProps<{
    options: readonly GridOption[]
    placeholder: string
    searchPlaceholder?: string
    /** Shown instead of the label of the picked option. */
    displayLabel?: string | null
    /** `false`: no search box. `GridSelectCell` is this. */
    searchable?: boolean
  }>(),
  {
    searchPlaceholder: "Search…",
    displayLabel: undefined,
    searchable: true,
  },
)

const { isEditing } = useGridCell()
const text = useOptionText(props)
</script>

<template>
  <GridComboboxEditor
    v-if="isEditing"
    :options="options"
    :text="text"
    :search-placeholder="searchPlaceholder"
    :searchable="searchable"
  />
  <GridCellDisplay v-else>{{ text }}</GridCellDisplay>
</template>
