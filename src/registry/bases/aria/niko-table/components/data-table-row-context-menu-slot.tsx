"use client"

import * as React from "react"

import type { RowData } from "@tanstack/react-table"
import { DataTableRowContextMenu } from "./data-table-row-context-menu"

export interface DataTableRowContextMenuSlotProps<TData extends RowData> {
  /**
   * The row menu. Preferred (shadcn/composable) form is a declarative
   * component that reads the row via `useDataTableRow()`:
   *
   *   <DataTableRowContextMenuSlot>
   *     <TeamRowMenu onEdit={…} onDelete={…} />
   *   </DataTableRowContextMenuSlot>
   *
   * A `(row) => menu` function is also accepted for cases that would rather
   * close over the row explicitly.
   */
  children: React.ReactNode | ((row: TData) => React.ReactNode)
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
/** The menu around each row. Bodies read it here, so only tables with a slot load it. */
DataTableRowContextMenuSlot.Shell = DataTableRowContextMenu
