"use client"

/**
 * Internal to Niko Table (this base only). In your own code import from
 * `@/components/ui/`. Code copied from a Niko Table example keeps its imports.
 *
 * Niko Table's popover adapter, React Aria build. Base UI-shaped API
 * (`Popover open onOpenChange`, `PopoverTrigger render`, `PopoverContent
 * align side sideOffset`) on shadcn's React Aria `PopoverTrigger` (React Aria
 * `DialogTrigger`, which owns the open state) and `Popover`.
 *
 * `PopoverTrigger render` hands the press to that element (with the trigger's
 * children inside it when given): the Button adapter (or shadcn's Button)
 * takes it directly, a plain element through `Pressable`.
 */
import * as React from "react"
import { mergeProps } from "react-aria"
import {
  OverlayTriggerStateContext,
  Pressable,
  type Placement,
} from "react-aria-components"

import {
  Popover as PopoverPrimitive,
  PopoverTrigger as PopoverRoot,
} from "@/components/ui/popover"

type Side = "top" | "right" | "bottom" | "left"
type Align = "start" | "center" | "end"
type PressableChild = React.ComponentProps<typeof Pressable>["children"]

function toPlacement(side: Side, align: Align): Placement {
  if (align === "center") return side
  if (side === "top" || side === "bottom") return `${side} ${align}`
  return `${side} ${align === "start" ? "top" : "bottom"}`
}

/**
 * The positioning variables Niko Table's classes read (Base UI's names, which
 * Radix's sit in front of), from React Aria's own: React Aria sets none of
 * them, so `w-(--anchor-width)` or `max-w-(--available-width)` would be
 * invalid and drop.
 */
const POSITION_VARS = {
  "--anchor-width": "var(--trigger-width)",
  "--transform-origin": "var(--trigger-anchor-point)",
  // shortcut: the viewport less React Aria's default 12px containerPadding on
  // each side, not the room beside the trigger; enough, as React Aria shifts
  // the popover to fit. Measure it if a popup needs the exact room.
  "--available-width": "calc(100vw - 24px)",
} as React.CSSProperties

function useDataState() {
  const isOpen = React.useContext(OverlayTriggerStateContext)?.isOpen ?? false
  return isOpen ? "open" : "closed"
}

function Popover({
  open,
  defaultOpen,
  onOpenChange,
  children,
}: {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Radix option; React Aria popovers are always modal. */
  modal?: boolean
  children?: React.ReactNode
}) {
  return (
    <PopoverRoot
      isOpen={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
    >
      {children}
    </PopoverRoot>
  )
}

function PopoverTrigger({
  render,
  asChild,
  children,
  ...props
}: React.ComponentProps<"button"> & {
  render?: React.ReactElement
  /** @deprecated Pass `render` instead. Still works as before. */
  asChild?: boolean
}) {
  const state = { "data-state": useDataState() }
  // The trigger's own props (refs, handlers, classes) merge onto `render`.
  // `asChild` (the old spelling): the child element is the trigger.
  const element = (
    asChild && React.isValidElement(children)
      ? children
      : render && children !== undefined
        ? React.cloneElement(render, undefined, children)
        : render
  ) as React.ReactElement<object> | undefined
  const child = element ? (
    React.cloneElement(element, mergeProps(element.props, props, state))
  ) : (
    <button type="button" {...props} {...state}>
      {children}
    </button>
  )
  // A host element (a plain <button>, <a>) cannot take React Aria's press
  // itself, so Pressable gives it one. A component child (the Button
  // adapter, shadcn's Button) takes it directly; wrapping it too would
  // register the press twice.
  return typeof child.type === "string" ? (
    <Pressable>{child as PressableChild}</Pressable>
  ) : (
    child
  )
}

function PopoverContent({
  align = "center",
  side = "bottom",
  sideOffset = 4,
  alignOffset = 0,
  id,
  className,
  style,
  children,
  ...props
}: Omit<
  React.ComponentProps<typeof PopoverPrimitive>,
  | "children"
  | "className"
  | "placement"
  | "offset"
  | "crossOffset"
  | "isOpen"
  | "onOpenChange"
  | "triggerRef"
> & {
  align?: Align
  side?: Side
  sideOffset?: number
  alignOffset?: number
  /** Radix puts it on the popup; React Aria's popover takes no `id`. */
  id?: string
  className?: string
  children?: React.ReactNode
}) {
  return (
    <PopoverPrimitive
      {...props}
      placement={toPlacement(side, align)}
      offset={sideOffset}
      crossOffset={alignOffset}
      className={className}
      style={values => ({
        ...POSITION_VARS,
        ...(typeof style === "function" ? style(values) : style),
      })}
      data-state={useDataState()}
    >
      {id ? (
        <div id={id} className="contents">
          {children}
        </div>
      ) : (
        children
      )}
    </PopoverPrimitive>
  )
}

export { Popover, PopoverContent, PopoverTrigger }
