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
  ["AltGr @", { key: "@", ctrlKey: true, altKey: true }],
  ["AltGr €", { key: "€", ctrlKey: true, altKey: true }],
  ["AltGr ł", { key: "ł", ctrlKey: true, altKey: true }],
  ["Option ø", { key: "ø", altKey: true }],
])("%s starts editing with that character", (_, init) => {
  const { startEditing, press } = setup()
  press(init)
  expect(startEditing).toHaveBeenCalledWith(
    { rowId: "r0", columnId: "a" },
    init.key,
  )
})

test.each([
  ["Ctrl+b", { key: "b", ctrlKey: true }],
  ["Cmd+b", { key: "b", metaKey: true }],
])("%s does not start editing", (_, init) => {
  const { startEditing, press } = setup()
  press(init)
  expect(startEditing).not.toHaveBeenCalled()
})
