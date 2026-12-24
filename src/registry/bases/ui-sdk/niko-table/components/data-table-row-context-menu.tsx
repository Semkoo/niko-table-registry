"use client"
"use no memo"

import * as React from "react"

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"

import { DataTableRowMenuScope } from "./data-table-row-menu"

const RowContextMenuContext = React.createContext<{
  row: unknown
  isOpen: boolean
} | null>(null)

function useRowContextMenuState() {
  const context = React.useContext(RowContextMenuContext)
  if (!context)
    throw new Error(
      "Row context menu pieces must be inside <DataTableRowContextMenu>.",
    )
  return context
}

/**
 * A right-click menu around one row or card. Nest the element it opens on and
 * the menu, as with shadcn's own `ContextMenu`. The bodies build it from
 * `DataTableRowContextMenuSlot`; use it directly for card views.
 *
 * @example
 * <DataTableRowContextMenu row={player}>
 *   <DataTableRowContextMenuTrigger>
 *     <PlayerCard player={player} />
 *   </DataTableRowContextMenuTrigger>
 *   <DataTableRowContextMenuContent>
 *     <PlayerRowMenu onView={view} onRemove={remove} />
 *   </DataTableRowContextMenuContent>
 * </DataTableRowContextMenu>
 */
export function DataTableRowContextMenu({
  row,
  children,
}: {
  /**
   * The row's `original` data, which the menu inside reads with
   * `useDataTableRow()`.
   */
  row: unknown
  children: React.ReactNode
}) {
  const [isOpen, setIsOpen] = React.useState(false)
  const value = React.useMemo(() => ({ row, isOpen }), [row, isOpen])
  return (
    <RowContextMenuContext.Provider value={value}>
      <ContextMenu onOpenChange={setIsOpen}>{children}</ContextMenu>
    </RowContextMenuContext.Provider>
  )
}

/**
 * The element the menu opens on. The right-click listener is merged onto it, so
 * no wrapper node is added and table markup (`<tbody> > <tr>`) stays valid. It
 * carries `data-context-menu-open` while the menu is open; the row styles use it
 * to show which row the menu acts on.
 */
export function DataTableRowContextMenuTrigger({
  children,
}: {
  children: React.ReactElement
}) {
  const { isOpen } = useRowContextMenuState()
  const trigger = isOpen
    ? React.cloneElement(
        children as React.ReactElement<{ "data-context-menu-open"?: string }>,
        { "data-context-menu-open": "" },
      )
    : children
  return <ContextMenuTrigger render={trigger} />
}

/**
 * The menu. Nest a `<XRowMenu>` built from `RowMenuItem`/… (see
 * `data-table-row-menu`), the same one the row's "…" dropdown shows, or raw
 * `ContextMenuItem`s. It only mounts on open.
 */
export function DataTableRowContextMenuContent({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  const { row } = useRowContextMenuState()
  return (
    <ContextMenuContent
      className={className}
      // A row's menu would sit inside <tbody> (invalid HTML): render it into
      // the body. Submenus follow.
      container={typeof document === "undefined" ? null : document.body}
    >
      <DataTableRowMenuScope row={row} surface="context">
        {children}
      </DataTableRowMenuScope>
    </ContextMenuContent>
  )
}

DataTableRowContextMenu.displayName = "DataTableRowContextMenu"
DataTableRowContextMenuTrigger.displayName = "DataTableRowContextMenuTrigger"
DataTableRowContextMenuContent.displayName = "DataTableRowContextMenuContent"
