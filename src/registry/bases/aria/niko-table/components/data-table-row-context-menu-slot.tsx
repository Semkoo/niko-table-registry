"use client"

import * as React from "react"

import type { RowData } from "@tanstack/react-table"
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
 * row and surface from context. The body's `renderRowContextMenu` prop still
 * works and wins when both are present.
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

/**
 * Resolve the effective per-row menu renderer for a body: the explicit
 * `renderRowContextMenu` prop wins; otherwise a nested
 * `<DataTableRowContextMenuSlot>` child (declarative node or function),
 * honouring its optional `enabledFor` predicate.
 */
function resolveRowContextMenuRenderer<TData extends RowData>(
  prop: ((row: TData) => React.ReactNode) | undefined,
  children: React.ReactNode,
): ((row: TData) => React.ReactNode) | undefined {
  if (prop) return prop

  let slotProps: DataTableRowContextMenuSlotProps<TData> | undefined
  React.Children.forEach(children, child => {
    if (!React.isValidElement(child)) return
    // Match by displayName — reference equality breaks across re-exports / HMR.
    const type = child.type as { displayName?: string }
    if (
      child.type === DataTableRowContextMenuSlot ||
      type.displayName === "DataTableRowContextMenuSlot"
    ) {
      slotProps = child.props as DataTableRowContextMenuSlotProps<TData>
    }
  })
  if (!slotProps) return undefined

  const { children: menu, enabledFor } = slotProps
  return (row: TData) => {
    if (enabledFor && !enabledFor(row)) return null
    return typeof menu === "function"
      ? (menu as (row: TData) => React.ReactNode)(row)
      : menu
  }
}

/**
 * Resolve whether a row menu is enabled. Bodies use this result as a memo
 * invalidation value so an `enabledFor` predicate that depends on outside
 * state makes memoized rows re-render when that state changes.
 */
export function useResolvedRowContextMenuEnabled<TData extends RowData>(
  prop: ((row: TData) => React.ReactNode) | undefined,
  children: React.ReactNode,
): ((row: TData) => boolean) | undefined {
  let slotProps: DataTableRowContextMenuSlotProps<TData> | undefined
  React.Children.forEach(children, child => {
    if (!React.isValidElement(child)) return
    const type = child.type as { displayName?: string }
    if (
      child.type === DataTableRowContextMenuSlot ||
      type.displayName === "DataTableRowContextMenuSlot"
    ) {
      slotProps = child.props as DataTableRowContextMenuSlotProps<TData>
    }
  })

  const resolved = prop
    ? () => true
    : slotProps
      ? slotProps.enabledFor
        ? (row: TData) => slotProps!.enabledFor!(row)
        : () => true
      : undefined
  const latestRef = React.useRef(resolved)
  latestRef.current = resolved
  const hasPredicate = !!resolved

  return React.useMemo(
    () =>
      hasPredicate
        ? (row: TData) => latestRef.current?.(row) ?? false
        : undefined,
    [hasPredicate],
  )
}

/**
 * Body-side hook: resolve the per-row menu renderer and return a **stable**
 * callback identity, so memoized rows (`BodyRow`) don't re-render just because
 * the body re-rendered. `resolveRowContextMenuRenderer` returns a fresh
 * function each render (it closes over `children`); we keep the latest in a ref
 * and hand out a stable wrapper that reads it. The wrapper identity only
 * changes when the presence of a menu changes.
 */
export function useResolvedRowContextMenuRenderer<TData extends RowData>(
  prop: ((row: TData) => React.ReactNode) | undefined,
  children: React.ReactNode,
): ((row: TData) => React.ReactNode) | undefined {
  const resolved = resolveRowContextMenuRenderer(prop, children)
  const latestRef = React.useRef(resolved)

  latestRef.current = resolved
  const hasMenu = !!resolved
  return React.useMemo(
    () =>
      hasMenu
        ? (row: TData) =>
            // A memoized row keeps whatever this returns until the row itself
            // re-renders. Return an element that reads the latest menu in its
            // own render (menu content mounts when the menu opens), so items
            // composed by permission and their handlers are never stale.
            latestRef.current?.(row) == null ? null : (
              <LatestRowMenu row={row} latestRef={latestRef} />
            )
        : undefined,
    [hasMenu],
  )
}

function LatestRowMenu<TData extends RowData>({
  row,
  latestRef,
}: {
  row: TData
  latestRef: React.RefObject<((row: TData) => React.ReactNode) | undefined>
}) {
  return <>{latestRef.current?.(row)}</>
}
