<script setup lang="ts">
/** The input of `GridTextCell` and `GridNumberCell`, there while one edits. */
import {
  onBeforeUnmount,
  onMounted,
  shallowRef,
  useTemplateRef,
  type ComponentPublicInstance,
  type HTMLAttributes,
} from "vue"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { useGridCell, type ResolveCell } from "../lib/use-grid-cell"
import { cellTriggerClass } from "./cell-styles"

const props = defineProps<{
  resolveCell: ResolveCell
  placeholder?: string
  align?: "left" | "right"
  inputmode?: HTMLAttributes["inputmode"]
}>()

const {
  cell,
  columnId,
  isSelected,
  required,
  editSeed,
  stopEditing,
  commit,
  fillSelection,
  moveFocus,
  tabNext,
} = useGridCell()

const before = cell.value.raw
const text = shallowRef(editSeed.value ?? before)
let isDone = false

const resolved = () => props.resolveCell(columnId.value, text.value)

/** Saves once. An unchanged text is no edit, and no undo step. */
function save() {
  if (isDone) return
  isDone = true
  if (text.value !== before) commit(resolved())
  stopEditing()
}
// Closed from outside: another cell became active, or the row scrolled away.
onBeforeUnmount(save)

function onKeydown(event: KeyboardEvent) {
  // The keys that confirm Japanese or Chinese text are not ours. Safari sends
  // that Enter after the composition ends, as keyCode 229.
  if (event.isComposing || event.keyCode === 229) return
  switch (event.key) {
    case "Enter":
      if (event.metaKey || event.ctrlKey) {
        isDone = true
        fillSelection(resolved())
        stopEditing()
      } else {
        save()
        moveFocus(1, 0)
      }
      break
    case "Tab":
      save()
      tabNext(event.shiftKey)
      break
    case "Escape":
      isDone = true
      stopEditing()
      break
    default:
      return
  }
  event.preventDefault()
}

const input = useTemplateRef<ComponentPublicInstance>("input")
onMounted(() => {
  ;(input.value?.$el as HTMLInputElement | undefined)?.focus({
    preventScroll: true,
  })
})
</script>

<template>
  <Input
    ref="input"
    v-model="text"
    type="text"
    :inputmode="inputmode"
    :placeholder="placeholder"
    :aria-label="placeholder"
    :aria-invalid="cell.status === 'invalid'"
    :aria-required="required || undefined"
    :class="
      cn(
        cellTriggerClass({
          status: cell.status,
          isFocused: true,
          isSelected,
          isEmpty: false,
        }),
        align === 'right' && 'text-right',
      )
    "
    @blur="save"
    @keydown="onKeydown"
  />
</template>
