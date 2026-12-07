"use client"

/**
 * Internal to Niko Table (this base only). In your own code import from
 * `@/components/ui/`. Code copied from a Niko Table example keeps its imports.
 *
 * Niko Table's dialog adapter, React Aria build. Base UI-shaped API
 * (`Dialog open onOpenChange`, `DialogTrigger render`, `DialogClose render`,
 * `DialogContent`) on shadcn's React Aria `DialogTrigger` (React Aria
 * `DialogTrigger`, which owns the open state) and `Dialog` (a React Aria
 * modal, which owns focus and dismissal). A dialog with no `DialogTrigger`
 * (opened only through `open`) uses shadcn's `Dialog` in its controlled form.
 *
 * `render` hands the press to that element: the Button adapter (or shadcn's
 * Button) takes it directly, a plain element through `Pressable`.
 */
import * as React from "react"
import { mergeProps } from "react-aria"
import { OverlayTriggerStateContext, Pressable } from "react-aria-components"

import {
  Dialog as DialogModal,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger as DialogRoot,
} from "@/components/ui/dialog"

type TriggerProps = React.ComponentProps<"button"> & {
  render?: React.ReactElement
  /** @deprecated Pass `render` instead. Still works as before. */
  asChild?: boolean
}

/**
 * `render` with the trigger's `children` inside it when given; with `asChild`
 * (the old spelling), the child element itself.
 */
function withChildren(
  render: React.ReactElement | undefined,
  children: React.ReactNode,
  asChild?: boolean,
) {
  return (
    asChild && React.isValidElement(children)
      ? children
      : render && children !== undefined
        ? React.cloneElement(render, undefined, children)
        : render
  ) as React.ReactElement<object> | undefined
}

type PressableChild = React.ComponentProps<typeof Pressable>["children"]
type OpenProps = {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

/** Root props for a dialog with no trigger; read by `DialogContent`. */
const StandaloneContext = React.createContext<OpenProps | null>(null)

/** Whether a `DialogTrigger` element is written anywhere in `node`. */
function hasTrigger(node: React.ReactNode): boolean {
  return React.Children.toArray(node).some(
    child =>
      React.isValidElement<{ children?: React.ReactNode }>(child) &&
      (child.type === DialogTrigger || hasTrigger(child.props.children)),
  )
}

function Dialog({
  open,
  defaultOpen,
  onOpenChange,
  children,
}: OpenProps & { children?: React.ReactNode }) {
  // React Aria's DialogTrigger warns when it has nothing to press, so a
  // controlled dialog with no trigger written inside it skips it. An
  // uncontrolled one keeps it: its trigger may be inside another component.
  if (open !== undefined && !hasTrigger(children))
    return (
      <StandaloneContext.Provider value={{ open, defaultOpen, onOpenChange }}>
        {children}
      </StandaloneContext.Provider>
    )
  return (
    <DialogRoot
      isOpen={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
    >
      {children}
    </DialogRoot>
  )
}

/**
 * `child` with React Aria's press: a host element through `Pressable`, a
 * component (the Button adapter, shadcn's Button) directly. Wrapping a
 * component too would register the press twice.
 */
function withPress(child: React.ReactElement, onPress?: () => void) {
  return typeof child.type === "string" ? (
    <Pressable onPress={onPress}>{child as PressableChild}</Pressable>
  ) : (
    child
  )
}

/** React Aria's DialogTrigger presses the `render` element. */
function DialogTrigger({ render, asChild, children, ...props }: TriggerProps) {
  const standalone = React.useContext(StandaloneContext)
  // A trigger the root could not see (rendered by another component inside a
  // controlled dialog) toggles through the root's own `onOpenChange`.
  const toggle = standalone
    ? () => standalone.onOpenChange?.(!standalone.open)
    : undefined
  const own = toggle ? mergeProps(props, { onClick: toggle }) : props
  const element = withChildren(render, children, asChild)
  return withPress(
    element ? (
      React.cloneElement(
        element,
        // A host element gets the toggle through Pressable instead.
        mergeProps(
          element.props,
          typeof element.type === "string" ? props : own,
        ),
      )
    ) : (
      <button type="button" {...props}>
        {children}
      </button>
    ),
    toggle,
  )
}

/** A close button: React Aria's Dialog closes on `slot="close"`. */
function DialogClose({ render, asChild, children, ...props }: TriggerProps) {
  const state = React.useContext(OverlayTriggerStateContext)
  const element = withChildren(render, children, asChild)
  return withPress(
    element ? (
      React.cloneElement(
        element,
        mergeProps(element.props, props, { slot: "close" }),
      )
    ) : (
      <button type="button" {...props}>
        {children}
      </button>
    ),
    () => state?.close(),
  )
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
}: {
  className?: string
  children?: React.ReactNode
  showCloseButton?: boolean
}) {
  const standalone = React.useContext(StandaloneContext)
  return (
    <DialogModal
      className={className}
      showCloseButton={showCloseButton}
      {...(standalone && {
        isOpen: standalone.open,
        defaultOpen: standalone.defaultOpen,
        onOpenChange: standalone.onOpenChange,
      })}
    >
      {children}
    </DialogModal>
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
}
