"use client"
"use no memo"

import * as React from "react"

import type { RowData } from "@tanstack/react-table"
import {
  DataTableRowContextMenu,
  DataTableRowContextMenuContent,
  DataTableRowContextMenuTrigger,
} from "./data-table-row-context-menu"

export interface DataTableRowContextMenuSlotProps<TData extends RowData> {
  /**
   * The row menu: a component that reads its row via `useDataTableRow()`:
   *
   *   <DataTableRowContextMenuSlot>
   *     <TeamRowMenu onEdit={…} onDelete={…} />
   *   </DataTableRowContextMenuSlot>
   */
  children: React.ReactNode
  /**
   * Optional per-row predicate — return `false` to give a specific row no
   * menu (e.g. locked/browse-only rows). Table-level gating (e.g. "no manage
   * permission") is better done by simply not rendering the slot at all.
   */
  enabledFor?: (row: TData) => boolean
}

/**
 * Declarative, composable row context menu for niko-table bodies.
 *
 * Nest it inside a `DataTableBody` / `DataTableVirtualizedBody` — or any of
 * the four DnD bodies (`DataTableDndBody`, `DataTableDndColumnBody`,
 * `DataTableVirtualizedDndBody`, `DataTableVirtualizedDndColumnBody`) — so
 * the per-row menu reads as part of the table's JSX tree. It renders nothing
 * itself — the body detects it among its children and renders its menu for
 * every (enabled) row inside a `DataTableRowMenuScope`, so a declarative
 * `<XRowMenu>` composed from `RowMenuItem` / `RowMenuSub` / … resolves the
 * row and surface from context.
 *
 * @example
 * <DataTableVirtualizedBody estimateSize={44}>
 *   <DataTableRowContextMenuSlot enabledFor={(m) => !m.isLocked}>
 *     <PoolRowMenu onOffer={…} onDirectAssign={…} />
 *   </DataTableRowContextMenuSlot>
 *   <DataTableVirtualizedSkeleton rows={8} />
 * </DataTableVirtualizedBody>
 */
export function DataTableRowContextMenuSlot<TData extends RowData>(
  _props: DataTableRowContextMenuSlotProps<TData>,
): null {
  return null
}
DataTableRowContextMenuSlot.displayName = "DataTableRowContextMenuSlot"
/** The menu pieces. Bodies read them here, so only tables with a slot load them. */
DataTableRowContextMenuSlot.Menu = DataTableRowContextMenu
DataTableRowContextMenuSlot.Trigger = DataTableRowContextMenuTrigger
DataTableRowContextMenuSlot.Content = DataTableRowContextMenuContent
