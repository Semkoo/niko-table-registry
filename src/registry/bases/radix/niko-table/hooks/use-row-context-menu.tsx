"use client"
"use no memo"

import * as React from "react"

import type { RowData } from "@tanstack/react-table"
import type {
  DataTableRowContextMenuSlot,
  DataTableRowContextMenuSlotProps,
} from "../components/data-table-row-context-menu-slot"

/** What a body gives its rows when a `DataTableRowContextMenuSlot` is nested. */
export interface RowContextMenu<TData extends RowData> {
  /** Whether this row has a menu right now. */
  has(row: TData): boolean
  /** The row element with its right-click menu, or as is when it has none. */
  wrap(row: TData, rowElement: React.ReactElement): React.ReactElement
}

type SlotElement<TData extends RowData> = React.ReactElement<
  DataTableRowContextMenuSlotProps<TData>,
  typeof DataTableRowContextMenuSlot
>

/**
 * Body-side hook: find a nested `<DataTableRowContextMenuSlot>` and return a
 * **stable** `RowContextMenu`, so memoized rows don't re-render just because
 * the body did. Its identity only changes when the slot appears or goes away.
 *
 * This file must not import the slot or the menu at runtime: the menu pieces
 * come from the slot element itself (`Slot.Menu`), so a table without a row
 * menu never loads the context-menu code.
 */
export function useRowContextMenu<TData extends RowData>(
  children: React.ReactNode,
): RowContextMenu<TData> | undefined {
  let slot: SlotElement<TData> | undefined
  React.Children.forEach(children, child => {
    if (!React.isValidElement(child)) return
    const type = child.type as { displayName?: string }
    if (type.displayName === "DataTableRowContextMenuSlot") {
      slot = child as SlotElement<TData>
    }
  })
  const slotRef = React.useRef(slot)
  slotRef.current = slot

  // Rows are memoized, so an open menu hears about a new slot from here.
  const [openMenus] = React.useState(() => new Set<() => void>())
  React.useLayoutEffect(() => {
    openMenus.forEach(update => update())
  }, [slot, openMenus])

  const hasSlot = !!slot
  return React.useMemo(() => {
    if (!hasSlot) return undefined
    const has = (row: TData) => resolveMenu(slotRef.current, row) != null
    const getSlot = () => slotRef.current
    const subscribe = (update: () => void) => {
      openMenus.add(update)
      return () => {
        openMenus.delete(update)
      }
    }
    return {
      has,
      wrap: (row, rowElement) => {
        const Slot = slotRef.current?.type
        if (!Slot || !has(row)) return rowElement
        // A memoized row keeps this element until the row itself re-renders.
        // The menu reads the slot itself, on open and while open, so items
        // composed by permission and their handlers are never stale.
        return (
          <Slot.Menu row={row}>
            <Slot.Trigger>{rowElement}</Slot.Trigger>
            <Slot.Content>
              <LatestRowMenu
                row={row}
                getSlot={getSlot}
                subscribe={subscribe}
              />
            </Slot.Content>
          </Slot.Menu>
        )
      },
    }
  }, [hasSlot, openMenus])
}

function resolveMenu<TData extends RowData>(
  slot: SlotElement<TData> | undefined,
  row: TData,
): React.ReactNode {
  if (!slot) return null
  const { children, enabledFor } = slot.props
  return enabledFor && !enabledFor(row) ? null : children
}

function LatestRowMenu<TData extends RowData>({
  row,
  getSlot,
  subscribe,
}: {
  row: TData
  getSlot: () => SlotElement<TData> | undefined
  subscribe: (update: () => void) => () => void
}) {
  const slot = React.useSyncExternalStore(subscribe, getSlot, getSlot)
  return <>{resolveMenu(slot, row)}</>
}
