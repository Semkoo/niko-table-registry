<script lang="ts">
  /**
   * One editable cell. Put the kind of cell inside it; it reads the rest itself.
   *
   * @example
   * {#snippet priceCell({ row })}
   *   <DataGridCell row={row.original} columnId="price">
   *     <GridNumberCell {resolveCell} />
   *   </DataGridCell>
   * {/snippet}
   */
  import { setContext, type Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import { cn } from "#lib/utils.js"
  import { useDataGridContext } from "../hooks/use-data-grid-context.js"
  import { gridCellKey, type GridCellContext } from "../hooks/use-grid-cell.js"
  import {
    isCellInBounds,
    type CellPosition,
    type CellState,
    type GridRow,
    type SelectionBounds,
  } from "../types/grid-cell.js"

  let {
    class: className,
    row,
    columnId,
    required = false,
    children,
  }: {
    class?: ClassValue
    /** The row as you gave it to the table: `row.original`. */
    row: GridRow
    columnId: string
    /** The column needs a value: its editor says so to screen readers. */
    required?: boolean
    children?: Snippet
  } = $props()

  const context = useDataGridContext()
  const { grid } = context

  const EMPTY: CellState<string> = { raw: "", value: null, status: "empty" }
  const cell = $derived(
    (row[columnId] as CellState<string> | undefined) ?? EMPTY,
  )
  const position = (): CellPosition => ({ rowId: row.id, columnId })
  const isAt = (at: CellPosition | null) =>
    at?.rowId === row.id && at.columnId === columnId

  // Every cell works these out again when the selection moves, but only the ones
  // whose answer changes redraw. Keep each answer a plain value: a new object is
  // always a change.
  const rowIndex = $derived(context.displayIndexOf(row.id) ?? -1)
  const columnIndex = $derived(context.columnIds.indexOf(columnId))
  const isInside = (bounds: SelectionBounds | null | undefined) =>
    !!bounds && isCellInBounds(bounds, rowIndex, columnIndex)
  const isFocused = $derived(isAt(grid.focusedCell))
  const isEditing = $derived(isAt(grid.editingCell))
  const isSelected = $derived(isInside(context.selectionBounds))

  /** The sides of the rectangle this cell is on: "top left", or "" inside it. */
  function sidesOf(bounds: SelectionBounds | null | undefined) {
    if (!bounds || !isInside(bounds)) return undefined
    return join({
      top: rowIndex === bounds.minRow,
      bottom: rowIndex === bounds.maxRow,
      left: columnIndex === bounds.minColIndex,
      right: columnIndex === bounds.maxColIndex,
    })
  }
  const join = (sides: Record<string, boolean>) =>
    Object.keys(sides)
      .filter(side => sides[side])
      .join(" ")
  const split = (sides = "") => sides.split(" ").filter(Boolean)

  const fillSides = $derived(sidesOf(context.features.fill?.fillBounds))
  const moveSides = $derived(sidesOf(context.features.move?.moveBounds))
  /** The borders to grab for a move. */
  const gripSides = $derived(
    context.features.move && !isEditing
      ? sidesOf(context.selectionBounds)
      : undefined,
  )
  const copySides = $derived.by(() => {
    // By id, so the outline stays on its cells when the table sorts.
    const range = context.features.clipboard?.copiedRange
    if (!range?.rowIds.has(row.id) || !range.columnIds.has(columnId)) {
      return undefined
    }
    return join({
      top: range.firstRowId === row.id,
      bottom: range.lastRowId === row.id,
      left: range.firstColumnId === columnId,
      right: range.lastColumnId === columnId,
    })
  })
  const hasFillHandle = $derived(
    !!context.features.fill &&
      rowIndex === context.selectionBounds?.maxRow &&
      columnIndex === context.selectionBounds.maxColIndex,
  )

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

  setContext<GridCellContext>(gridCellKey, {
    get rowId() {
      return row.id
    },
    get columnId() {
      return columnId
    },
    get row() {
      return row
    },
    get cell() {
      return cell
    },
    get isFocused() {
      return isFocused
    },
    get isSelected() {
      return isSelected
    },
    get isEditing() {
      return isEditing
    },
    get required() {
      return required
    },
    get editSeed() {
      return isEditing ? grid.editSeed : null
    },
    startEditing: () => grid.startEditing(position()),
    stopEditing: () => {
      // Not the editor of a cell that became active meanwhile.
      if (isAt(grid.editingCell)) grid.stopEditing()
    },
    commit: next => grid.setCell(row.id, columnId, next),
    fillSelection: context.fillSelectionWith,
    moveFocus: context.moveFocus,
    tabNext: context.tabNext,
  })

  // ---- Keyboard focus follows the active cell ----
  let root: HTMLElement
  /** A click outside the cells takes the focus out of the open editor. */
  let isLeaving = false

  const findControl = () =>
    root.querySelector<HTMLElement>(
      'input, textarea, select, button, [contenteditable]:not([contenteditable="false"]), [tabindex]:not([tabindex="-1"])',
    )
  function takeFocus() {
    const control = findControl()
    if (control && !control.contains(document.activeElement)) {
      control.focus({ preventScroll: true })
    }
  }
  /** Someone types in a search box: a row that scrolls in must not take it. */
  const isTypingElsewhere = () => {
    const active = document.activeElement
    return active?.matches("input, textarea") && !active.closest("[data-cell]")
  }
  // Also when it is drawn: a virtual body adds the row when it scrolls into view.
  let isDrawn = false
  $effect(() => {
    const isFirst = !isDrawn
    isDrawn = true
    if (!isFocused || isEditing) return
    // The browser is about to move it there.
    if (!isLeaving && !(isFirst && isTypingElsewhere())) takeFocus()
    isLeaving = false
  })

  // For a screen reader the `<td>` is the cell of the grid.
  const isInvalid = $derived(cell.status === "invalid")
  $effect(() => mark("aria-selected", isSelected))
  $effect(() => mark("aria-invalid", isInvalid))
  function mark(name: string, isOn: boolean) {
    const td = isOn && root.closest("td")
    if (!td) return
    td.setAttribute(name, "true")
    return () => td.removeAttribute(name)
  }

  function handleBlur({ relatedTarget }: FocusEvent) {
    isLeaving =
      isEditing &&
      relatedTarget instanceof Element &&
      !relatedTarget.closest("[data-cell], [data-grid-cell-editor]")
  }
  function handleMouseDown(event: MouseEvent) {
    // A click in the open editor puts the caret there.
    if (isEditing) return
    context.onCellMouseDown(position(), event)
    // Beside the control the browser would give the focus to the scroll box.
    const control = findControl()
    if (control?.contains(event.target as Node)) return
    event.preventDefault()
    if (control) takeFocus()
    else context.root?.focus({ preventScroll: true })
  }
</script>

{#snippet outline(
  kind: string,
  sides: string,
  className: string,
  borders: Record<string, string>,
)}
  <div
    aria-hidden="true"
    data-grid-outline={kind}
    class={[
      "pointer-events-none absolute inset-0 border-0 border-primary",
      className,
      split(sides).map(side => borders[side]),
    ]}
  ></div>
{/snippet}

<!-- Not `relative`: `contain: layout` holds the overlays just the same, and a
     positioned box in every cell slows down scrolling. -->
<!-- The keyboard's way is in `DataGrid`. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  bind:this={root}
  class={cn("h-full w-full contain-layout", className)}
  data-cell="{row.id}:{columnId}"
  data-cell-column={columnId}
  onmousedown={handleMouseDown}
  ondblclick={() => grid.startEditing(position())}
  onblurcapture={handleBlur}
>
  {#if copySides !== undefined}
    {@render outline("copy", copySides, "z-[6] border-dashed", THIN)}
  {/if}
  {#if fillSides !== undefined}
    {@render outline("fill", fillSides, "z-[6] border-dashed", THIN)}
  {/if}
  {#if moveSides !== undefined}
    {@render outline("move", moveSides, "z-[7] bg-primary/5", THICK)}
  {/if}
  <!-- On the cell and not on its control, whose own focus style would win. -->
  {#if isFocused}
    <div
      aria-hidden="true"
      data-grid-outline="active"
      class="pointer-events-none absolute inset-0 z-[7] border-2 border-primary"
    ></div>
  {/if}
  {#each split(gripSides) as side (side)}
    <div
      class={["absolute z-[8] cursor-move", GRIP[side]]}
      data-grid-grip={side}
      onmousedown={event => context.features.move?.startMove(event, position())}
    ></div>
  {/each}
  <!-- Inside the corner: the table cuts off what sticks out of a cell. The box
       around the square makes it easy to grab. -->
  {#if hasFillHandle}
    <div
      aria-hidden="true"
      data-grid-fill-handle
      class="group/fill absolute right-0 bottom-0 z-[9] flex size-3.5 cursor-crosshair items-end justify-end"
      onmousedown={event => context.features.fill?.startFill(event)}
      ondblclick={event => {
        event.stopPropagation()
        context.features.fill?.fillDown()
      }}
    >
      <div
        class="size-2 rounded-[1px] border border-background bg-primary shadow-sm transition-transform group-hover/fill:scale-125"
      ></div>
    </div>
  {/if}
  {@render children?.()}
</div>
