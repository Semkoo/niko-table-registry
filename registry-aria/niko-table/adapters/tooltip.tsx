"use client"

/**
 * Internal to Niko Table (this base only). In your own code import from
 * `@/components/ui/`. Code copied from a Niko Table example keeps its imports.
 *
 * Niko Table's tooltip adapter, React Aria build. Base UI-shaped API
 * (`TooltipProvider`, `Tooltip`, `TooltipTrigger render`, `TooltipContent
 * side`) on shadcn's React Aria `TooltipTrigger` (which makes the first child
 * focusable) and `Tooltip` popup.
 */
import * as React from "react"
import { mergeProps } from "react-aria"
import type { Placement } from "react-aria-components"

import {
  Tooltip as TooltipPopup,
  TooltipTrigger as TooltipRoot,
} from "@/components/ui/tooltip"

type Side = "top" | "right" | "bottom" | "left"
type Align = "start" | "center" | "end"

function toPlacement(side: Side, align: Align): Placement {
  if (align === "center") return side
  if (side === "top" || side === "bottom") return `${side} ${align}`
  return `${side} ${align === "start" ? "top" : "bottom"}`
}

// React Aria has no provider: the provider's delay feeds each shadcn
// TooltipTrigger's own `delay` prop.
const TooltipDelayContext = React.createContext<number | undefined>(undefined)

/** Radix-shaped provider; it only carries the delay (Radix or Base UI name). */
function TooltipProvider({
  delayDuration,
  delay,
  children,
}: {
  /** Radix name. */
  delayDuration?: number
  /** Base UI name; accepted so a spread of both typechecks. */
  delay?: number
  children?: React.ReactNode
}) {
  return (
    <TooltipDelayContext.Provider value={delayDuration ?? delay}>
      {children}
    </TooltipDelayContext.Provider>
  )
}

function Tooltip({
  open,
  defaultOpen,
  onOpenChange,
  delayDuration,
  children,
}: {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  delayDuration?: number
  children?: React.ReactNode
}) {
  const providerDelay = React.useContext(TooltipDelayContext)
  return (
    <TooltipRoot
      delay={delayDuration ?? providerDelay}
      closeDelay={0}
      isOpen={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
    >
      {children}
    </TooltipRoot>
  )
}

/** shadcn's TooltipTrigger passes its focus props and ref to `render` here. */
function TooltipTrigger({
  render,
  asChild,
  children,
  ...props
}: React.ComponentProps<"button"> & {
  render?: React.ReactElement
  /** @deprecated Pass `render` instead. Still works as before. */
  asChild?: boolean
}) {
  // `asChild` (the old spelling): the child element is the trigger.
  const element = (
    asChild && React.isValidElement(children)
      ? children
      : render && children !== undefined
        ? React.cloneElement(render, undefined, children)
        : render
  ) as React.ReactElement<object> | undefined
  if (element) {
    // A `tabIndex` set on the element wins over the one React Aria's
    // Focusable adds: `-1` keeps a hint (in a menu, say) out of the tab
    // order, as on the other bases, whose triggers add none.
    const { tabIndex } = element.props as { tabIndex?: number }
    return React.cloneElement(
      element,
      mergeProps(
        element.props,
        props,
        tabIndex === undefined ? {} : { tabIndex },
      ),
    )
  }
  return (
    <button type="button" {...props}>
      {children}
    </button>
  )
}

function TooltipContent({
  side = "top",
  align = "center",
  sideOffset = 4,
  alignOffset = 0,
  className,
  children,
}: {
  side?: Side
  align?: Align
  sideOffset?: number
  alignOffset?: number
  className?: string
  children?: React.ReactNode
}) {
  return (
    <TooltipPopup
      placement={toPlacement(side, align)}
      offset={sideOffset}
      crossOffset={alignOffset}
      className={className}
    >
      {children}
    </TooltipPopup>
  )
}

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger }
