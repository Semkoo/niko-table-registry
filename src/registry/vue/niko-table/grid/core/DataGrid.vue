<script setup lang="ts" generic="TRow extends GridRow">
/**
 * Makes the table inside it editable: the active cell, the selection and the
 * keyboard. Put it in `DataTableRoot`, around `DataTable`. Copy and paste, fill
 * and the rest are pieces you put inside it; one you leave out adds nothing.
 *
 * @example
 * <DataTableRoot :data="grid.rows" :columns="columns">
 *   <DataGrid :grid="grid">
 *     <DataGridClipboard :resolve-cell="resolveCell" />
 *     <DataTable>…</DataTable>
 *   </DataGrid>
 * </DataTableRoot>
 */
import {
  computed,
  provide,
  shallowReactive,
  useTemplateRef,
  watch,
  type HTMLAttributes,
} from "vue"
import { useEventListener } from "@vueuse/core"
import { TooltipProvider } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { useDataTable } from "../../lib/use-data-table"
import type { DataTableRow } from "../../types"
import {
  dataGridKey,
  type DataGridContext,
  type GridFeatures,
} from "../lib/use-data-grid-context"
import type { DataGridState } from "../lib/use-data-grid"
import { cellAtPoint, useGridDrag } from "../lib/use-grid-drag"
import { useGridKeyboard } from "../lib/use-grid-keyboard"
import { useGridNavigation } from "../lib/use-grid-navigation"
import { useGridScroll } from "../lib/use-grid-scroll"
import { useGridSelection } from "../lib/use-grid-selection"
import {
  isCellInBounds,
  type CellPosition,
  type GridRow,
} from "../types/grid-cell"

const props = defineProps<{
  /** What `useDataGrid()` gave you. */
  grid: DataGridState<TRow>
  class?: HTMLAttributes["class"]
  /**
   * `@request-shortcuts`: someone pressed `?`. A prop and not an emit, so the
   * grid knows whether anyone listens: if not, `?` types like any key.
   */
  onRequestShortcuts?: () => void
}>()

const { table, scrollContainer } = useDataTable<TRow>()
const root = useTemplateRef<HTMLElement>("root")
const grid = props.grid
// Everything inside keeps the grid it started with.
watch(
  () => props.grid,
  () => console.warn("DataGrid: to show another grid, give it a `:key`."),
)

// ---- What is shown ----
const model = computed(() => table.getRowModel())
const rows = computed(() => model.value.rows as readonly DataTableRow<TRow>[])

const columnIds = computed<readonly string[]>(last => {
  const editable = new Set(grid.columnIds)
  const ids = table
    .getVisibleLeafColumns()
    .map(column => column.id)
    .filter(id => editable.has(id))
  return last?.join("\n") === ids.join("\n") ? last : ids
})

/** Cells ask row by row: try the row found last, then the one below it. */
let last = 0
function displayIndexOf(rowId: string): number | undefined {
  const row = model.value.rowsById[rowId]
  if (!row) return undefined
  if (rows.value[last]?.id !== rowId) last++
  if (rows.value[last]?.id !== rowId) {
    // Compares references: 0.2ms in 1M rows. A list of every row's place takes
    // 90ms after each edit.
    last = rows.value.indexOf(row as DataTableRow<TRow>)
    // A sorted parent row is a copy of the one in `rowsById`.
    if (last < 0) last = rows.value.findIndex(shown => shown.id === rowId)
  }
  return last < 0 ? undefined : last
}

const display = { grid, rows, columnIds, displayIndexOf }
const selection = useGridSelection(display)
const navigation = useGridNavigation({
  ...display,
  scrollContainer,
  isFiltered() {
    const search = table.atoms.globalFilter?.get() as unknown
    return (
      !!table.atoms.columnFilters?.get().length ||
      (typeof search === "string" ? !!search.trim() : search != null)
    )
  },
})
useGridScroll(display)

const features = shallowReactive<GridFeatures>({})
const onKeydown = useGridKeyboard({
  grid,
  navigation,
  lastPlace: () => ({
    row: rows.value.length - 1,
    column: columnIds.value.length - 1,
  }),
  clearSelection: selection.clearSelection,
  clearCopiedRange: () => features.clipboard?.clearCopiedRange(),
  onRequestShortcuts: () => props.onRequestShortcuts,
})

// ---- Mouse ----
const startDrag = useGridDrag()

function isInSelection({ rowId, columnId }: CellPosition) {
  return isCellInBounds(
    selection.selectionBounds.value,
    displayIndexOf(rowId) ?? -1,
    columnIds.value.indexOf(columnId),
  )
}

function onCellMouseDown(cell: CellPosition, event: MouseEvent) {
  // A right-click in the selection keeps it: the menu is for all of it.
  if (event.button === 2) {
    if (!isInSelection(cell)) grid.selectCell(cell)
    return
  }
  if (event.shiftKey) grid.extendSelectionTo(cell)
  else grid.selectCell(cell)
  startDrag({
    step(pointer) {
      const over = cellAtPoint(pointer)
      const active = grid.focusedCell
      if (
        over &&
        (over.rowId !== active?.rowId || over.columnId !== active.columnId)
      ) {
        grid.extendSelectionTo(over)
      }
    },
  })
}

/** What the grid opens outside of itself: using it is no click elsewhere. */
const OWN_LAYERS =
  '[role="menu"],[role="dialog"],[data-slot*="menu"],[data-slot*="dialog"],[data-slot*="popover"],[data-grid-cell-editor]'

useEventListener(
  "mousedown",
  event => {
    const target = event.target as Element | null
    if (!target || root.value?.contains(target)) return
    if (!target.closest(OWN_LAYERS)) grid.deselect()
  },
  { capture: true },
)

const context: DataGridContext<TRow> = {
  ...display,
  ...selection,
  moveFocus: navigation.moveFocus,
  tabNext: navigation.tabNext,
  onCellMouseDown,
  features,
  root,
}
provide(dataGridKey, context)
</script>

<template>
  <!-- Why a cell is wrong shows at once, not after a second. -->
  <TooltipProvider :delay-duration="0">
    <div
      ref="root"
      role="grid"
      tabindex="0"
      :class="cn('outline-none', props.class)"
      @keydown.capture="onKeydown"
    >
      <slot />
    </div>
  </TooltipProvider>
</template>
