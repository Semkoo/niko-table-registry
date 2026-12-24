"use client"
"use no memo"

import * as React from "react"
import { createPortal } from "react-dom"
import { Pressable } from "react-aria-components"

import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu"

import { DataTableRowMenuScope } from "./data-table-row-menu"

/** Where the user right-clicked; the menu is open while it is set. */
type MenuPoint = { x: number; y: number } | null

const RowContextMenuContext = React.createContext<{
  row: unknown
  point: MenuPoint
  setPoint: (point: MenuPoint) => void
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
  const [point, setPoint] = React.useState<MenuPoint>(null)
  const value = React.useMemo(() => ({ row, point, setPoint }), [row, point])
  return (
    <RowContextMenuContext.Provider value={value}>
      {children}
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
  const { point, setPoint } = useRowContextMenuState()
  // A 500ms touch long-press opens the menu too, as on Base UI: iOS Safari
  // fires no `contextmenu`.
  const longPress = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const cancelLongPress = () => clearTimeout(longPress.current)
  React.useEffect(() => cancelLongPress, [])
  const rowElement = children as React.ReactElement<
    React.HTMLAttributes<HTMLElement> & { "data-context-menu-open"?: string }
  >
  return React.cloneElement(rowElement, {
    ...(point ? { "data-context-menu-open": "" } : {}),
    onContextMenu: (event: React.MouseEvent<HTMLElement>) => {
      // The row's own handler runs first and may preventDefault to opt out.
      rowElement.props.onContextMenu?.(event)
      if (event.defaultPrevented) return
      event.preventDefault()
      setPoint({ x: event.clientX, y: event.clientY })
    },
    onTouchStart: (event: React.TouchEvent<HTMLElement>) => {
      rowElement.props.onTouchStart?.(event)
      const touch = event.touches[0]
      cancelLongPress()
      if (!touch || event.touches.length > 1) return
      longPress.current = setTimeout(
        () => setPoint({ x: touch.clientX, y: touch.clientY }),
        500,
      )
    },
    onTouchMove: (event: React.TouchEvent<HTMLElement>) => {
      rowElement.props.onTouchMove?.(event)
      cancelLongPress()
    },
    onTouchEnd: (event: React.TouchEvent<HTMLElement>) => {
      rowElement.props.onTouchEnd?.(event)
      cancelLongPress()
    },
    onTouchCancel: (event: React.TouchEvent<HTMLElement>) => {
      rowElement.props.onTouchCancel?.(event)
      cancelLongPress()
    },
  })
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
  const { row, point, setPoint } = useRowContextMenuState()
  if (!point) return null
  // shadcn's ContextMenuTrigger wants a pressable child; a pressable <tr>
  // would block text selection and add a Tab stop per row. The menu anchors
  // to a zero-size point at the pointer instead, mounted only while open.
  return createPortal(
    <ContextMenuTrigger
      isOpen
      onOpenChange={open => {
        if (!open) setPoint(null)
      }}
    >
      <Pressable>
        <span
          role="button"
          aria-hidden
          tabIndex={-1}
          style={{
            position: "fixed",
            left: point.x,
            top: point.y,
            width: 0,
            height: 0,
          }}
        />
      </Pressable>
      <ContextMenu autoFocus="first" offset={0} className={className}>
        <DataTableRowMenuScope row={row} surface="context">
          {children}
        </DataTableRowMenuScope>
      </ContextMenu>
    </ContextMenuTrigger>,
    document.body,
  )
}

DataTableRowContextMenu.displayName = "DataTableRowContextMenu"
DataTableRowContextMenuTrigger.displayName = "DataTableRowContextMenuTrigger"
DataTableRowContextMenuContent.displayName = "DataTableRowContextMenuContent"
