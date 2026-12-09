import { renderHook } from "@testing-library/react"
import type * as React from "react"
import { expect, test, vi } from "vitest"

import type { UseDataGrid } from "@/components/niko-table/grid/hooks/use-data-grid"
import { useGridKeyboard } from "@/components/niko-table/grid/hooks/use-grid-keyboard"
import type { GridNavigation } from "@/components/niko-table/grid/hooks/use-grid-navigation"
import type { GridRow } from "@/components/niko-table/grid/types/grid-cell"

function setup() {
  const startEditing = vi.fn()
  const grid = { startEditing } as unknown as UseDataGrid<GridRow>
  const nav = {} as GridNavigation
  const { result } = renderHook(() =>
    useGridKeyboard({
      grid,
      nav,
      focusedCell: { rowId: "r0", columnId: "a" },
      editingCell: null,
      displayIndexOf: () => 0,
      rowCount: 1,
      columnCount: 1,
      clearSelection: () => {},
      clearCopiedRange: undefined,
      onRequestShortcuts: undefined,
    }),
  )
  const press = (init: Partial<KeyboardEvent> & { key: string }) => {
    const target = document.createElement("div")
    const event = {
      altKey: false,
      ctrlKey: false,
      metaKey: false,
      shiftKey: false,
      target,
      currentTarget: target,
      preventDefault: () => {},
      stopPropagation: () => {},
      ...init,
    } as unknown as React.KeyboardEvent<HTMLDivElement>
    result.current(event)
  }
  return { startEditing, press }
}

// #407: AltGr arrives as Ctrl+Alt (Windows), Option as Alt (Mac).
test.each([
  ["AltGr @", { key: "@", code: "KeyQ", ctrlKey: true, altKey: true }],
  ["AltGr €", { key: "€", code: "KeyE", ctrlKey: true, altKey: true }],
  ["AltGr ł", { key: "ł", code: "KeyL", ctrlKey: true, altKey: true }],
  ["Option ø", { key: "ø", code: "KeyO", altKey: true }],
  ["plain a", { key: "a", code: "KeyA" }],
  ["Shift+A", { key: "A", code: "KeyA", shiftKey: true }],
])("%s starts editing with that character", (_, init) => {
  const { startEditing, press } = setup()
  press(init)
  expect(startEditing).toHaveBeenCalledWith(
    { rowId: "r0", columnId: "a" },
    init.key,
  )
})

test.each([
  ["Ctrl+b", { key: "b", code: "KeyB", ctrlKey: true }],
  ["Cmd+b", { key: "b", code: "KeyB", metaKey: true }],
  // Alt / Ctrl+Alt with a plain letter or digit is a browser or menu shortcut.
  ["Alt+f", { key: "f", code: "KeyF", altKey: true }],
  ["Ctrl+Alt+t", { key: "t", code: "KeyT", ctrlKey: true, altKey: true }],
  // AZERTY: key "a" sits on code KeyQ; still a shortcut, whatever the layout.
  ["AZERTY Alt+a", { key: "a", code: "KeyQ", altKey: true }],
  ["Alt+numpad 1", { key: "1", code: "Numpad1", altKey: true }],
  ["Alt+2", { key: "2", code: "Digit2", altKey: true }],
])("%s does not start editing", (_, init) => {
  const { startEditing, press } = setup()
  press(init)
  expect(startEditing).not.toHaveBeenCalled()
})
