<script setup lang="ts">
/**
 * A yes or no cell. It saves `"true"` and `"false"`. A click, Enter and Space
 * change it: there is no editor to open.
 */
import { computed, watch } from "vue"
import { Checkbox } from "@/components/ui/checkbox"
import { cn } from "@/lib/utils"
import { useGridCell } from "../lib/use-grid-cell"
import { cellTriggerClass } from "./cell-styles"

const props = withDefaults(
  defineProps<{
    /** The texts that count as ticked, in any case. */
    truthy?: readonly string[]
    /** The name of the column, for screen readers. */
    label?: string
  }>(),
  { truthy: () => ["true", "1", "yes"] },
)

const { cell, isFocused, isSelected, isEditing, required, ...actions } =
  useGridCell()

const truthy = computed(() => props.truthy.map(text => text.toLowerCase()))
const isChecked = computed(() =>
  truthy.value.includes(cell.value.raw.trim().toLowerCase()),
)

function toggle() {
  // Ticked has to read back as ticked: save a text that `truthy` holds.
  const on = truthy.value.includes("true")
    ? "true"
    : (props.truthy[0] ?? "true")
  const raw = isChecked.value ? "false" : on
  actions.commit({ raw, value: raw, status: "valid" })
}

// Enter, Space and typing open an editor. Here that means a change.
watch(
  isEditing,
  editing => {
    if (!editing) return
    toggle()
    actions.stopEditing()
  },
  { immediate: true },
)
</script>

<template>
  <div
    :class="
      cn(
        cellTriggerClass({
          status: cell.status,
          isFocused,
          isSelected,
          isEmpty: false,
        }),
        'justify-center',
      )
    "
  >
    <!-- A double-click is two changes: without `.stop` the cell adds a third. -->
    <Checkbox
      tabindex="-1"
      :model-value="isChecked"
      :aria-label="label ?? (isChecked ? 'Checked' : 'Unchecked')"
      :required="required"
      @update:model-value="toggle"
      @dblclick.stop
    />
  </div>
</template>
