"use client"

/**
 * Internal to Niko Table (this base only). In your own code import from
 * `@/components/ui/`. Code copied from a Niko Table example keeps its imports.
 *
 * Niko Table's sheet adapter, React Aria build. Base UI-shaped API
 * (`Sheet open onOpenChange`, `SheetClose render`, `SheetContent`) on
 * shadcn's React Aria `Sheet` (a React Aria modal, which owns focus and
 * dismissal) in its controlled form. Niko Table opens sheets only through
 * `open`, so there is no `SheetTrigger` and no React Aria `DialogTrigger`.
 *
 * `SheetClose render`: the Button adapter (or shadcn's Button) closes
 * through React Aria's `slot="close"`, a plain element through `Pressable`.
 */
import * as React from "react"
import { mergeProps } from "react-aria"
import { OverlayTriggerStateContext, Pressable } from "react-aria-components"

import {
  Sheet as SheetModal,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

type PressableChild = React.ComponentProps<typeof Pressable>["children"]
type OpenProps = {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

/** Root props, read by `SheetContent`. */
const SheetContext = React.createContext<OpenProps>({})

function Sheet({
  open,
  defaultOpen,
  onOpenChange,
  children,
}: OpenProps & { children?: React.ReactNode }) {
  return (
    <SheetContext.Provider value={{ open, defaultOpen, onOpenChange }}>
      {children}
    </SheetContext.Provider>
  )
}

/** A close button: React Aria's Dialog closes on `slot="close"`. */
function SheetClose({
  render,
  asChild,
  children,
  ...props
}: React.ComponentProps<"button"> & {
  render?: React.ReactElement
  /** @deprecated Pass `render` instead. Still works as before. */
  asChild?: boolean
}) {
  const state = React.useContext(OverlayTriggerStateContext)
  // `asChild` (the old spelling): the child element is the trigger.
  const element = (
    asChild && React.isValidElement(children)
      ? children
      : render && children !== undefined
        ? React.cloneElement(render, undefined, children)
        : render
  ) as React.ReactElement<object> | undefined
  const child = element ? (
    React.cloneElement(
      element,
      mergeProps(element.props, props, { slot: "close" }),
    )
  ) : (
    <button type="button" {...props}>
      {children}
    </button>
  )
  // A host element cannot take React Aria's press itself; Pressable gives it
  // one. A component child closes through `slot="close"`.
  return typeof child.type === "string" ? (
    <Pressable onPress={() => state?.close()}>
      {child as PressableChild}
    </Pressable>
  ) : (
    child
  )
}

function SheetContent({
  className,
  children,
  showCloseButton = true,
  side = "right",
}: {
  className?: string
  children?: React.ReactNode
  showCloseButton?: boolean
  side?: "top" | "right" | "bottom" | "left"
}) {
  const { open, defaultOpen, onOpenChange } = React.useContext(SheetContext)
  return (
    <SheetModal
      isOpen={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      side={side}
      className={className}
      showCloseButton={showCloseButton}
    >
      {children}
    </SheetModal>
  )
}

export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
}
