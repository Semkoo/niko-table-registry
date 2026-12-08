/**
 * A memoized row keeps the menu element it got on its last render. When the
 * menu changes (an item composed by permission, a new handler), that kept
 * element must still render the latest menu.
 */
import * as React from "react"
import { render, screen } from "@testing-library/react"
import { expect, test } from "vitest"

import {
  DataTableRowContextMenuSlot,
  useResolvedRowContextMenuEnabled,
  useResolvedRowContextMenuRenderer,
} from "@/components/niko-table/components/data-table-row-context-menu-slot"

type Row = { id: string }
const captured: { renderMenu?: (row: Row) => React.ReactNode } = {}

function Body({ children }: { children: React.ReactNode }) {
  captured.renderMenu = useResolvedRowContextMenuRenderer<Row>(
    undefined,
    children,
  )
  return null
}

test("a kept menu element shows the latest menu", () => {
  const { rerender } = render(
    <Body>
      <DataTableRowContextMenuSlot>
        <span>Edit</span>
      </DataTableRowContextMenuSlot>
    </Body>,
  )
  const kept = captured.renderMenu!({ id: "1" }) // what a memoized row holds on to

  rerender(
    <Body>
      <DataTableRowContextMenuSlot>
        <span>Delete</span>
      </DataTableRowContextMenuSlot>
    </Body>,
  )
  render(<>{kept}</>)
  expect(screen.queryByText("Delete")).not.toBeNull()
  expect(screen.queryByText("Edit")).toBeNull()
})

test("enabledFor is re-read when outside state changes", () => {
  let locked = true
  const enabledCaptures: { enabled?: (row: Row) => boolean } = {}

  function EnabledBody({ children }: { children: React.ReactNode }) {
    enabledCaptures.enabled = useResolvedRowContextMenuEnabled<Row>(
      undefined,
      children,
    )
    return null
  }

  const { rerender } = render(
    <EnabledBody>
      <DataTableRowContextMenuSlot enabledFor={() => !locked}>
        <span>Edit</span>
      </DataTableRowContextMenuSlot>
    </EnabledBody>,
  )
  expect(enabledCaptures.enabled?.({ id: "1" })).toBe(false)

  locked = false
  rerender(
    <EnabledBody>
      <DataTableRowContextMenuSlot enabledFor={() => !locked}>
        <span>Edit</span>
      </DataTableRowContextMenuSlot>
    </EnabledBody>,
  )
  expect(enabledCaptures.enabled?.({ id: "1" })).toBe(true)
})
