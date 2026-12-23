"use client"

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
 * This file must not import the slot or the menu at runtime: the menu shell
 * comes from the slot element itself (`Slot.Shell`), so a table without a row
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

  const hasSlot = !!slot
  return React.useMemo(() => {
    if (!hasSlot) return undefined
    const has = (row: TData) => resolveMenu(slotRef.current, row) != null
    return {
      has,
      wrap: (row, rowElement) => {
        const Shell = slotRef.current?.type.Shell
        if (!Shell || !has(row)) return rowElement
        // A memoized row keeps this element until the row itself re-renders.
        // The menu is read when the content mounts (on open), so items composed
        // by permission and their handlers are never stale.
        return (
          <Shell row={row} trigger={rowElement}>
            <LatestRowMenu row={row} slotRef={slotRef} />
          </Shell>
        )
      },
    }
  }, [hasSlot])
}

function resolveMenu<TData extends RowData>(
  slot: SlotElement<TData> | undefined,
  row: TData,
): React.ReactNode {
  if (!slot) return null
  const { children: menu, enabledFor } = slot.props
  if (enabledFor && !enabledFor(row)) return null
  return typeof menu === "function" ? menu(row) : menu
}

function LatestRowMenu<TData extends RowData>({
  row,
  slotRef,
}: {
  row: TData
  slotRef: React.RefObject<SlotElement<TData> | undefined>
}) {
  return <>{resolveMenu(slotRef.current, row)}</>
}
