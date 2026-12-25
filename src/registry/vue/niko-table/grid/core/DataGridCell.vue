<script setup lang="ts">
/**
 * One editable cell. Put the kind of cell inside it; it reads the rest itself.
 *
 * @example
 * <template #price-cell="{ row }">
 *   <DataGridCell :row="row.original" column-id="price">
 *     <GridNumberCell :resolve-cell="resolveCell" />
 *   </DataGridCell>
 * </template>
 */
import { computed, onMounted, provide, useTemplateRef, watch } from "vue"
import { useDataGridContext } from "../lib/use-data-grid-context"
import { gridCellKey } from "../lib/use-grid-cell"
import {
  isCellInBounds,
  type CellPosition,
  type CellState,
  type GridRow,
  type SelectionBounds,
} from "../types/grid-cell"

const props = defineProps<{
  /** The row as you gave it to the table: `row.original`. */
  row: GridRow
  columnId: string
  /** The column needs a value: its editor says so to screen readers. */
  required?: boolean
}>()

const {
  grid,
  columnIds,
  displayIndexOf,
  selectionBounds,
  features,
  fillSelectionWith,
  moveFocus,
  tabNext,
  onCellMouseDown,
} = useDataGridContext()

const EMPTY: CellState<string> = { raw: "", value: null, status: "empty" }

const position = computed<CellPosition>(() => ({
  rowId: props.row.id,
  columnId: props.columnId,
}))
const isAt = (cell: CellPosition | null) =>
  cell?.rowId === props.row.id && cell.columnId === props.columnId

// Every cell works these out again when the selection moves, but only the ones
// whose answer changes redraw. Keep each answer a plain value: a new object is
// always a change.
const rowIndex = computed(() => displayIndexOf(props.row.id) ?? -1)
const columnIndex = computed(() => columnIds.value.indexOf(props.columnId))
const isInside = (bounds: SelectionBounds | null | undefined) =>
  !!bounds && isCellInBounds(bounds, rowIndex.value, columnIndex.value)
const isFocused = computed(() => isAt(grid.focusedCell))
const isEditing = computed(() => isAt(grid.editingCell))
const isSelected = computed(() => isInside(selectionBounds.value))

/** The sides of the rectangle this cell is on: "top left", or "" inside it. */
function sidesOf(bounds: SelectionBounds | null | undefined) {
  if (!bounds || !isInside(bounds)) return undefined
  return [
    rowIndex.value === bounds.minRow && "top",
    rowIndex.value === bounds.maxRow && "bottom",
    columnIndex.value === bounds.minColIndex && "left",
    columnIndex.value === bounds.maxColIndex && "right",
  ]
    .filter(Boolean)
    .join(" ")
}
const fillSides = computed(() => sidesOf(features.fill?.fillBounds.value))
const moveSides = computed(() => sidesOf(features.move?.moveBounds.value))
/** The borders to grab for a move. */
const gripSides = computed(() =>
  features.move && !isEditing.value
    ? sidesOf(selectionBounds.value)
    : undefined,
)
const copySides = computed(() => {
  // By id, so the outline stays on its cells when the table sorts.
  const range = features.clipboard?.copiedRange.value
  const { rowId, columnId } = position.value
  if (!range?.rowIds.has(rowId) || !range.columnIds.has(columnId)) {
    return undefined
  }
  return [
    range.firstRowId === rowId && "top",
    range.lastRowId === rowId && "bottom",
    range.firstColumnId === columnId && "left",
    range.lastColumnId === columnId && "right",
  ]
    .filter(Boolean)
    .join(" ")
})
const hasFillHandle = computed(() => {
  const bounds = selectionBounds.value
  return (
    !!features.fill &&
    rowIndex.value === bounds?.maxRow &&
    columnIndex.value === bounds.maxColIndex
  )
})

const THIN: Record<string, string> = {
  top: "border-t",
  right: "border-r",
  bottom: "border-b",
  left: "border-l",
}
const THICK: Record<string, string> = {
  top: "border-t-2",
  right: "border-r-2",
  bottom: "border-b-2",
  left: "border-l-2",
}
const GRIP: Record<string, string> = {
  top: "top-0 right-0 left-0 h-1.5",
  right: "top-0 right-0 bottom-0 w-1.5",
  bottom: "right-0 bottom-0 left-0 h-1.5",
  left: "top-0 bottom-0 left-0 w-1.5",
}
const split = (sides: string) => sides.split(" ").filter(Boolean)

provide(gridCellKey, {
  rowId: computed(() => props.row.id),
  columnId: computed(() => props.columnId),
  cell: computed(
    () => (props.row[props.columnId] as CellState<string> | undefined) ?? EMPTY,
  ),
  isFocused,
  isSelected,
  isEditing,
  required: computed(() => props.required),
  editSeed: computed(() => (isEditing.value ? grid.editSeed : null)),
  startEditing: () => grid.startEditing(position.value),
  stopEditing: () => {
    if (isEditing.value) grid.stopEditing()
  },
  commit: next => grid.setCell(props.row.id, props.columnId, next),
  fillSelection: fillSelectionWith,
  moveFocus,
  tabNext,
})

function onMouseDown(event: MouseEvent) {
  // A click in the open editor puts the caret there.
  if (!isEditing.value) onCellMouseDown(position.value, event)
}

// ---- Keyboard focus follows the active cell ----
const root = useTemplateRef<HTMLElement>("root")
function takeFocus() {
  if (!isFocused.value || isEditing.value) return
  const control = root.value?.querySelector<HTMLElement>(
    'input, textarea, select, button, [contenteditable]:not([contenteditable="false"]), [tabindex]:not([tabindex="-1"])',
  )
  if (control && !control.contains(document.activeElement)) {
    control.focus({ preventScroll: true })
  }
}
// Also when it is drawn: a virtual body adds the row when it scrolls into view.
// But not away from someone who types in a search box meanwhile.
onMounted(() => {
  const active = document.activeElement
  if (active?.matches("input, textarea") && !active.closest("[data-cell]")) {
    return
  }
  takeFocus()
})
watch(() => isFocused.value && !isEditing.value, takeFocus, { flush: "post" })
</script>

<template>
  <!-- Not `relative`: `contain: layout` holds the overlays just the same, and a
       positioned box in every cell slows down scrolling. -->
  <div
    ref="root"
    class="h-full w-full contain-layout"
    :data-cell="`${row.id}:${columnId}`"
    :data-cell-column="columnId"
    @mousedown="onMouseDown"
    @dblclick="grid.startEditing(position)"
  >
    <div
      v-if="copySides !== undefined"
      aria-hidden="true"
      data-grid-outline="copy"
      :class="[
        'pointer-events-none absolute inset-0 z-[6] border-0 border-dashed border-primary',
        split(copySides).map(side => THIN[side]),
      ]"
    />
    <div
      v-if="fillSides !== undefined"
      aria-hidden="true"
      data-grid-outline="fill"
      :class="[
        'pointer-events-none absolute inset-0 z-[6] border-0 border-dashed border-primary',
        split(fillSides).map(side => THIN[side]),
      ]"
    />
    <div
      v-if="moveSides !== undefined"
      aria-hidden="true"
      data-grid-outline="move"
      :class="[
        'pointer-events-none absolute inset-0 z-[7] border-0 border-primary bg-primary/5',
        split(moveSides).map(side => THICK[side]),
      ]"
    />
    <!-- On the cell and not on its control, whose own focus style would win. -->
    <div
      v-if="isFocused"
      aria-hidden="true"
      data-grid-outline="active"
      class="pointer-events-none absolute inset-0 z-[7] border-2 border-primary"
    />
    <div
      v-for="side in split(gripSides ?? '')"
      :key="side"
      :class="['absolute z-[8] cursor-move', GRIP[side]]"
      :data-grid-grip="side"
      @mousedown="features.move?.startMove($event, position)"
    />
    <!-- Inside the corner: the table cuts off what sticks out of a cell. The box
         around the square makes it easy to grab. -->
    <div
      v-if="hasFillHandle"
      aria-label="Fill handle — drag to fill the selection"
      class="group/fill absolute right-0 bottom-0 z-[9] flex size-3.5 cursor-crosshair items-end justify-end"
      @mousedown="features.fill?.startFill($event)"
      @dblclick.stop="features.fill?.fillDown()"
    >
      <div
        class="size-2 rounded-[1px] border border-background bg-primary shadow-sm transition-transform group-hover/fill:scale-125"
      />
    </div>
    <slot />
  </div>
</template>
