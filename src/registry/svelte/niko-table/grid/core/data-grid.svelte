<script lang="ts" generics="TRow extends GridRow">
  /**
   * Makes the table inside it editable: the active cell, the selection and the
   * keyboard. Put it in `DataTableRoot`, around `DataTable`. Copy and paste, fill
   * and the rest are pieces you put inside it; one you leave out adds nothing.
   *
   * @example
   * <DataTableRoot data={grid.rows} {columns}>
   *   <DataGrid {grid}>
   *     <DataGridClipboard {resolveCell} />
   *     <DataTable>…</DataTable>
   *   </DataGrid>
   * </DataTableRoot>
   */
  import { setContext, untrack, type Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import { TooltipProvider } from "#lib/components/ui/tooltip/index.js"
  import { cn } from "#lib/utils.js"
  import { useDataTable } from "../../hooks/use-data-table.svelte.js"
  import type { DataTableRow } from "../../types.js"
  import {
    dataGridKey,
    type DataGridContext,
    type GridFeatures,
  } from "../hooks/use-data-grid-context.js"
  import type { DataGridState } from "../hooks/use-data-grid.svelte.js"
  import { cellAtPoint, useGridDrag } from "../hooks/use-grid-drag.js"
  import { useGridKeyboard } from "../hooks/use-grid-keyboard.js"
  import { useGridNavigation } from "../hooks/use-grid-navigation.js"
  import { useGridScroll } from "../hooks/use-grid-scroll.svelte.js"
  import {
    useGridSelection,
    type GridDisplay,
  } from "../hooks/use-grid-selection.svelte.js"
  import {
    isCellInBounds,
    type CellPosition,
    type GridRow,
  } from "../types/grid-cell.js"

  let {
    grid: given,
    class: className,
    onRequestShortcuts,
    children,
  }: {
    /** What `useDataGrid()` gave you. */
    grid: DataGridState<TRow>
    class?: ClassValue
    /** Someone pressed `?`. Left out: `?` types like any key. */
    onRequestShortcuts?: () => void
    children?: Snippet
  } = $props()

  const data = useDataTable<TRow>()
  const { table } = data
  // Everything inside keeps the grid it started with.
  const grid = untrack(() => given)
  $effect(() => {
    if (given === grid) return
    console.warn(
      "DataGrid: to show another grid, put it in a `{#key grid}` block.",
    )
  })

  let root = $state.raw<HTMLElement | null>(null)
  let features = $state.raw<GridFeatures>({})

  // ---- What is shown ----
  const model = $derived(table.getRowModel())
  let lastIds: readonly string[] = []
  const columnIds = $derived.by(() => {
    const editable = new Set(grid.columnIds)
    const ids = table
      .getVisibleLeafColumns()
      .map(column => column.id)
      .filter(id => editable.has(id))
    // The same list for the same columns: every cell reads it.
    if (ids.join("\n") !== lastIds.join("\n")) lastIds = ids
    return lastIds
  })

  /** Cells ask row by row: try the row found last, then the one below it. */
  let last = 0
  function displayIndexOf(rowId: string): number | undefined {
    const { rows, rowsById } = model
    const row = rowsById[rowId]
    if (!row) return undefined
    if (rows[last]?.id !== rowId) last++
    if (rows[last]?.id !== rowId) {
      // Compares references: 0.2ms in 1M rows. A list of every row's place takes
      // 90ms after each edit.
      last = rows.indexOf(row)
      // A sorted parent row is a copy of the one in `rowsById`.
      if (last < 0) last = rows.findIndex(shown => shown.id === rowId)
    }
    return last < 0 ? undefined : last
  }

  const display: GridDisplay<TRow> = {
    get rows() {
      return model.rows as readonly DataTableRow<TRow>[]
    },
    get columnIds() {
      return columnIds
    },
    displayIndexOf,
  }
  const selection = useGridSelection(grid, display)
  const navigation = useGridNavigation({
    grid,
    display,
    scrollContainer: () => data.scrollContainer,
    isFiltered() {
      const search = table.atoms.globalFilter?.get() as unknown
      return (
        !!table.atoms.columnFilters?.get().length ||
        (typeof search === "string" ? !!search.trim() : search != null)
      )
    },
  })
  useGridScroll(grid, display)

  const handleKeydown = useGridKeyboard({
    grid,
    navigation,
    lastPlace: () => ({
      row: display.rows.length - 1,
      column: columnIds.length - 1,
    }),
    clearSelection: selection.clearSelection,
    clearCopiedRange: () => features.clipboard?.clearCopiedRange(),
    onRequestShortcuts: () => onRequestShortcuts,
  })

  // For a screen reader the table is the grid. The box around it also holds the
  // toolbar, which is no part of one.
  $effect(() => {
    const element = data.scrollContainer?.querySelector("table")
    element?.setAttribute("role", "grid")
    element?.setAttribute("aria-multiselectable", "true")
  })

  // ---- Mouse ----
  const startDrag = useGridDrag()

  function isInSelection({ rowId, columnId }: CellPosition) {
    return isCellInBounds(
      selection.selectionBounds,
      displayIndexOf(rowId) ?? -1,
      columnIds.indexOf(columnId),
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

  function handleOutsideMouseDown({ target }: MouseEvent) {
    if (!(target instanceof Element) || root?.contains(target)) return
    if (!target.closest(OWN_LAYERS)) grid.deselect()
  }

  setContext<DataGridContext<TRow>>(dataGridKey, {
    grid,
    get rows() {
      return display.rows
    },
    get columnIds() {
      return columnIds
    },
    displayIndexOf,
    get selectionBounds() {
      return selection.selectionBounds
    },
    get hasSelection() {
      return selection.selectionBounds !== null
    },
    selectRange: selection.selectRange,
    selectColumn: selection.selectColumn,
    selectRow: selection.selectRow,
    fillSelectionWith: selection.fillSelectionWith,
    clearSelection: selection.clearSelection,
    deleteSelectedRows: selection.deleteSelectedRows,
    insertRowsAbove: selection.insertRowsAbove,
    insertRowsBelow: selection.insertRowsBelow,
    moveFocus: navigation.moveFocus,
    tabNext: navigation.tabNext,
    onCellMouseDown,
    get features() {
      return features
    },
    set features(next) {
      features = next
    },
    get root() {
      return root
    },
  })
</script>

<svelte:window onmousedowncapture={handleOutsideMouseDown} />

<!-- Why a cell is wrong shows at once, not after a second. -->
<TooltipProvider delayDuration={0}>
  <!-- In the capture phase: a control in a cell would take the key first. -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div
    bind:this={root}
    role="group"
    data-slot="data-grid"
    tabindex="0"
    class={cn(
      "rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
      className,
    )}
    onkeydowncapture={handleKeydown}
  >
    {@render children?.()}
  </div>
</TooltipProvider>
