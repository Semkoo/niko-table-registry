import type { GridRow } from "../types/grid-cell.js"
import type { DataGridState } from "./use-data-grid.svelte.js"
import type { GridNavigation } from "./use-grid-navigation.js"

export interface UseGridKeyboardOptions<TRow extends GridRow> {
  grid: DataGridState<TRow>
  navigation: GridNavigation
  /** The place of the last row and of the last column. */
  lastPlace: () => { row: number; column: number }
  clearSelection: () => void
  clearCopiedRange: () => void
  /** Undefined when nobody listens: then `?` types like any key. */
  onRequestShortcuts: () => (() => void) | undefined
}

const ARROWS: Record<string, [rows: number, columns: number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
}

/**
 * The keys of the grid while no editor is open. Listen in the capture phase, so
 * it runs before a control in the cell does. `config/grid-shortcuts.svelte.ts` lists
 * the same keys for people: change both together.
 */
export function useGridKeyboard<TRow extends GridRow>({
  grid,
  navigation,
  lastPlace,
  clearSelection,
  clearCopiedRange,
  onRequestShortcuts,
}: UseGridKeyboardOptions<TRow>) {
  /** Whether the key was one of the grid's. */
  function handleKey(event: KeyboardEvent): boolean {
    const { key, shiftKey } = event
    const active = grid.focusedCell
    const mod = event.metaKey || event.ctrlKey

    if (mod) {
      const letter = key.toLowerCase()
      if (letter === "y" || (letter === "z" && shiftKey)) {
        grid.redo()
        return true
      }
      if (letter === "z") {
        grid.undo()
        return true
      }
      if (letter === "a") {
        navigation.selectAll()
        return true
      }
    }

    const arrow = ARROWS[key]
    if (arrow) {
      if (mod) navigation.moveToEdge(...arrow, shiftKey)
      else navigation.moveFocus(...arrow, shiftKey)
      return true
    }

    const last = lastPlace()
    switch (key) {
      case "Tab":
        // Nobody is in a cell yet: Tab goes past the grid.
        if (!active) return false
        navigation.tabNext(shiftKey)
        return true
      case "Home":
        if (mod) navigation.moveTo(0, 0, shiftKey)
        else if (active) {
          navigation.moveTo(navigation.activePlace().row, 0, shiftKey)
        }
        return true
      case "End":
        if (mod) navigation.moveTo(last.row, last.column, shiftKey)
        else if (active) {
          navigation.moveTo(navigation.activePlace().row, last.column, shiftKey)
        }
        return true
      case "PageUp":
        navigation.moveFocus(-navigation.pageRows(), 0, shiftKey)
        return true
      case "PageDown":
        navigation.moveFocus(navigation.pageRows(), 0, shiftKey)
        return true
      case "Delete":
      case "Backspace":
        clearSelection()
        return true
      case "Enter":
      case "F2":
        if (!active) return false
        grid.startEditing(active)
        return true
      case "Escape":
        clearCopiedRange()
        if (active) grid.selectCell(active)
        return true
    }
    if (!active) return false

    const requestShortcuts = onRequestShortcuts()
    if (key === "?" && !mod && requestShortcuts) {
      requestShortcuts()
      return true
    }

    // A key that types a character opens the editor with it. Ctrl alone makes a
    // shortcut, but Ctrl+Alt is AltGr on Windows and Alt is Option on a Mac:
    // both type characters. With them, a plain letter or digit is a shortcut
    // (Alt+F, Ctrl+Alt+T, Alt+numpad codes) on any layout.
    // shortcut: a combination that types a plain letter or digit does not open
    // the editor; rare, upgrade if a layout needs one.
    const isCharacter =
      key.length === 1 &&
      !event.metaKey &&
      !(event.ctrlKey && !event.altKey) &&
      !((event.ctrlKey || event.altKey) && /^[a-z0-9]$/i.test(key))
    if (!isCharacter) return false
    grid.startEditing(active, key === " " ? null : key)
    return true
  }

  return function onKeydown(event: KeyboardEvent) {
    if (grid.editingCell) return
    // Buttons and fields around the table keep their own keys.
    const target = event.target as HTMLElement
    if (target !== event.currentTarget && !target.closest("[data-cell]")) return
    if (handleKey(event)) {
      event.preventDefault()
      event.stopPropagation()
    }
  }
}
