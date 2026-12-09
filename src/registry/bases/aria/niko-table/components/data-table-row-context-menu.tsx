"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { Pressable } from "react-aria-components"

import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu"

import { DataTableRowMenuScope } from "./data-table-row-menu"

export interface DataTableRowContextMenuProps {
  /**
   * The row's `original` data. Provided to the menu children via
   * `DataTableRowMenuScope` so a declarative `<XRowMenu>` can read it with
   * `useDataTableRow()` and render the same items as the kebab dropdown.
   */
  row: unknown
  /**
   * The `<TableRow>` element the menu anchors to. The right-click listener is
   * merged onto this element, so no wrapper node is introduced and table
   * markup (`<tbody> > <tr>`) stays valid.
   */
  trigger: React.ReactElement
  /**
   * The menu items to show on right-click — compose `ContextMenuItem`,
   * `ContextMenuSeparator`, `ContextMenuSub`, etc. The portal + surface
   * chrome is owned here so callers only supply the actions.
   *
   * Tip: reuse the same items your row's "…" actions column renders so
   * right-click and the kebab menu stay in sync (write once).
   */
  children: React.ReactNode
  /** Extra className for the popup surface. */
  className?: string
  /** Opens no menu, as for a stand-in row that holds no data yet. */
  disabled?: boolean
}

/**
 * Attaches a right-click context menu to a single data-table row.
 *
 * Low-level primitive used internally by the bodies (and directly by card
 * views): pass the row's data as `row`, the row's `<TableRow>` element as
 * `trigger`, and the menu as `children`. Children are wrapped in a
 * `DataTableRowMenuScope surface="context"`, so a declarative `<XRowMenu>`
 * built from `RowMenuItem`/… (see `data-table-row-menu`) works here — as do
 * raw `ContextMenuItem`s. The popup is portalled and only mounts on open.
 *
 * @example
 * <DataTableRowContextMenu
 *   row={row.original}
 *   trigger={<TableRow data-row-id={row.id}>{cells}</TableRow>}
 * >
 *   <PlayerRowMenu onView={view} onRemove={remove} />
 * </DataTableRowContextMenu>
 */
export function DataTableRowContextMenu({
  row,
  trigger,
  children,
  className,
  disabled = false,
}: DataTableRowContextMenuProps) {
  // The point the user right-clicked; the menu is open while it is set.
  const [point, setPoint] = React.useState<{ x: number; y: number } | null>(
    null,
  )
  // A 500ms touch long-press opens the menu too, as on Base UI: iOS Safari
  // fires no `contextmenu`.
  const longPress = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const cancelLongPress = () => clearTimeout(longPress.current)
  // A long press started on one row must not open the menu for the next
  // row the body puts in this <tr>, or for a stand-in.
  React.useEffect(() => cancelLongPress, [row, disabled])
  const rowElement = trigger as React.ReactElement<
    React.HTMLAttributes<HTMLElement> & { "data-context-menu-open"?: string }
  >
  // Keep the anchored row visually highlighted while its menu is open, so the
  // user can see which row they're acting on. We stamp `data-context-menu-open`
  // on the row element; the table's row/cell styles react to it the same way
  // they react to `data-state="selected"`.
  const anchoredRow = React.cloneElement(rowElement, {
    ...(point ? { "data-context-menu-open": "" } : {}),
    onContextMenu: (event: React.MouseEvent<HTMLElement>) => {
      // The row's own handler runs first and may preventDefault to opt out.
      rowElement.props.onContextMenu?.(event)
      if (event.defaultPrevented || disabled) return
      event.preventDefault()
      setPoint({ x: event.clientX, y: event.clientY })
    },
    onTouchStart: (event: React.TouchEvent<HTMLElement>) => {
      rowElement.props.onTouchStart?.(event)
      const touch = event.touches[0]
      cancelLongPress()
      if (!touch || event.touches.length > 1 || disabled) return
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

  // shadcn's ContextMenuTrigger wants a pressable child; a pressable <tr>
  // would block text selection and add a Tab stop per row. The menu anchors
  // to a zero-size point at the pointer instead, mounted only while open.
  return (
    <>
      {anchoredRow}
      {point
        ? createPortal(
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
        : null}
    </>
  )
}

DataTableRowContextMenu.displayName = "DataTableRowContextMenu"
