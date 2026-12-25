<script setup lang="ts">
/**
 * A text cell. Double-click it, press Enter or start typing to edit.
 *
 * @example
 * <DataGridCell :row="row.original" column-id="name">
 *   <GridTextCell :resolve-cell="resolveCell" placeholder="Name" />
 * </DataGridCell>
 */
import { computed, type HTMLAttributes } from "vue"
import { useGridCell, type ResolveCell } from "../lib/use-grid-cell"
import GridCellDisplay from "./GridCellDisplay.vue"
import GridTextEditor from "./GridTextEditor.vue"

const props = defineProps<{
  /** Turns the typed text into a cell. */
  resolveCell: ResolveCell
  placeholder?: string
  /** `right` for numbers. */
  align?: "left" | "right"
  /** The keyboard a phone shows, such as `decimal`. */
  inputmode?: HTMLAttributes["inputmode"]
  /** How a valid value is shown, such as `25` as `$25.00`. Editing shows `25`. */
  format?: (raw: string) => string
}>()

const { cell, isEditing } = useGridCell()
const text = computed(() => {
  const { raw, status } = cell.value
  return props.format && status === "valid" ? props.format(raw) : raw
})
</script>

<template>
  <GridTextEditor
    v-if="isEditing"
    :resolve-cell="resolveCell"
    :placeholder="placeholder"
    :align="align"
    :inputmode="inputmode"
  />
  <GridCellDisplay v-else :align="align">{{
    text || placeholder
  }}</GridCellDisplay>
</template>
