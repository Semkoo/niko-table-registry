"use client"

/**
 * Internal to Niko Table (this base only). In your own code import from
 * `@/components/ui/`. Code copied from a Niko Table example keeps its imports.
 *
 * Niko Table's dropdown-menu adapter, React Aria build. Base UI-shaped API
 * (`DropdownMenuTrigger render`, `DropdownMenuContent align side`, items with
 * `onClick` / `disabled` / `variant`, submenus, radio groups) on top of
 * `react-aria-components` `MenuTrigger` / `Pressable` and the React Aria shadcn
 * dropdown-menu pieces (a React Aria `Menu` in a `Popover`).
 *
 * A React Aria menu is a collection: only items, labels, separators, groups
 * and submenus render inside it. Wrap any other content in
 * `DropdownMenuPanel`, which renders it as a non-focusable menu node.
 *
 * `DropdownMenuGroup`, `DropdownMenuLabel`, `DropdownMenuSeparator` and
 * `DropdownMenuPanel` render plain markup outside a menu's content (and inside
 * a panel, which is plain content too). React Aria's collection parts throw
 * there, and a column's standalone date and range filters show the menu's own
 * options in a popover.
 */
import * as React from "react"
import { mergeProps } from "react-aria"
import {
  Header,
  MenuTrigger,
  OverlayTriggerStateContext,
  Pressable,
  type Placement,
  type PressEvent,
} from "react-aria-components"

import {
  DropdownMenu as MenuPopover,
  DropdownMenuGroup as MenuSection,
  DropdownMenuItem as MenuItem,
  DropdownMenuLabel as MenuHeader,
  DropdownMenuSeparator as MenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent as SubmenuPopover,
  DropdownMenuSubTrigger as SubmenuItem,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

/** True inside a menu's content, where collection parts may render. */
const InMenu = React.createContext(false)

type Side = "top" | "right" | "bottom" | "left"
type Align = "start" | "center" | "end"
type PressableChild = React.ComponentProps<typeof Pressable>["children"]

function toPlacement(side: Side, align: Align): Placement {
  if (align === "center") return side
  if (side === "top" || side === "bottom") return `${side} ${align}`
  return `${side} ${align === "start" ? "top" : "bottom"}`
}

/** Plain text of a node tree, for React Aria's type-to-select. */
function textOf(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node)
  if (Array.isArray(node)) return node.map(textOf).join("")
  if (React.isValidElement<{ children?: React.ReactNode }>(node))
    return textOf(node.props.children)
  return ""
}

function DropdownMenu({
  open,
  defaultOpen,
  onOpenChange,
  children,
}: {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Radix option; React Aria menus are always modal. */
  modal?: boolean
  children?: React.ReactNode
}) {
  return (
    <MenuTrigger
      isOpen={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
    >
      {children}
    </MenuTrigger>
  )
}

function DropdownMenuTrigger({
  render,
  asChild,
  children,
  ...props
}: React.ComponentProps<"button"> & {
  render?: React.ReactElement
  /** @deprecated Pass `render` instead. Still works as before. */
  asChild?: boolean
}) {
  const isOpen = React.useContext(OverlayTriggerStateContext)?.isOpen ?? false
  const state = { "data-state": isOpen ? "open" : "closed" }
  // MenuTrigger hands its press, keyboard and aria props to the `render`
  // element; the trigger's own props merge onto it.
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

function DropdownMenuContent({
  align = "center",
  side = "bottom",
  sideOffset = 4,
  alignOffset = 0,
  className,
  children,
}: {
  align?: Align
  side?: Side
  sideOffset?: number
  alignOffset?: number
  className?: string
  children?: React.ReactNode
}) {
  return (
    <MenuPopover
      placement={toPlacement(side, align)}
      offset={sideOffset}
      crossOffset={alignOffset}
      className={className}
    >
      <InMenu.Provider value={true}>{children}</InMenu.Provider>
    </MenuPopover>
  )
}

interface DropdownMenuItemProps {
  /** Runs on pointer and keyboard activation; the press event carries `shiftKey`. */
  onClick?: (event: PressEvent) => void
  disabled?: boolean
  variant?: "default" | "destructive"
  inset?: boolean
  textValue?: string
  className?: string
  children?: React.ReactNode
}

function DropdownMenuItem({
  onClick,
  disabled,
  textValue,
  children,
  ...props
}: DropdownMenuItemProps) {
  return (
    <MenuItem
      {...props}
      onPress={onClick}
      isDisabled={disabled}
      textValue={textValue ?? textOf(children)}
    >
      {children}
    </MenuItem>
  )
}

function DropdownMenuSubTrigger({
  disabled,
  textValue,
  children,
  ...props
}: Omit<DropdownMenuItemProps, "onClick" | "variant">) {
  return (
    <SubmenuItem
      {...props}
      isDisabled={disabled}
      textValue={textValue ?? textOf(children)}
    >
      {children}
    </SubmenuItem>
  )
}

function DropdownMenuSubContent({
  sideOffset,
  alignOffset,
  className,
  children,
}: {
  className?: string
  children?: React.ReactNode
  sideOffset?: number
  alignOffset?: number
}) {
  return (
    <SubmenuPopover
      // Unset keeps the shadcn aria submenu defaults.
      {...(sideOffset === undefined ? {} : { offset: sideOffset })}
      {...(alignOffset === undefined ? {} : { crossOffset: alignOffset })}
      className={className}
    >
      {children}
    </SubmenuPopover>
  )
}

/** A collection part's props as plain markup: its class, content and the rest. */
function plain(props: {
  className?: unknown
  children?: unknown
  inset?: unknown
}) {
  const { className, children, inset, ...rest } = props
  return {
    ...(rest as React.HTMLAttributes<HTMLDivElement>),
    "data-inset": inset ? true : undefined,
    className: typeof className === "string" ? className : "",
    children:
      typeof children === "function" ? null : (children as React.ReactNode),
  }
}

function DropdownMenuGroup(props: React.ComponentProps<typeof MenuSection>) {
  if (React.useContext(InMenu)) return <MenuSection {...props} />
  return <div role="group" {...plain(props)} />
}

function DropdownMenuLabel(props: React.ComponentProps<typeof MenuHeader>) {
  if (React.useContext(InMenu)) return <MenuHeader {...props} />
  const { className, ...rest } = plain(props)
  return (
    <div
      {...rest}
      className={cn(
        "px-1.5 py-1 text-xs font-medium text-muted-foreground data-inset:pl-7",
        className,
      )}
    />
  )
}

function DropdownMenuSeparator(
  props: React.ComponentProps<typeof MenuSeparator>,
) {
  if (React.useContext(InMenu)) return <MenuSeparator {...props} />
  const { className, children: _children, ...rest } = plain(props)
  return (
    <div
      role="separator"
      {...rest}
      className={cn("-mx-1 my-1 h-px bg-border", className)}
    />
  )
}

function DropdownMenuRadioGroup({
  value,
  onValueChange,
  children,
}: {
  value?: string
  onValueChange?: (value: string) => void
  children?: React.ReactNode
}) {
  return (
    <DropdownMenuGroup
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={value === undefined ? [] : [value]}
      onSelectionChange={keys => {
        if (keys === "all") return
        const [key] = keys
        if (key !== undefined) onValueChange?.(String(key))
      }}
    >
      {children}
    </DropdownMenuGroup>
  )
}

function DropdownMenuRadioItem({
  value,
  disabled,
  textValue,
  children,
  ...props
}: Omit<DropdownMenuItemProps, "onClick" | "variant"> & { value: string }) {
  return (
    <MenuItem
      {...props}
      id={value}
      isDisabled={disabled}
      textValue={textValue ?? textOf(children)}
    >
      {children}
    </MenuItem>
  )
}

function stopMenuKeys(event: React.KeyboardEvent) {
  // Keep typing / arrows inside the panel's own controls; Escape still closes.
  if (event.key !== "Escape") event.stopPropagation()
}

function DropdownMenuPanel({ children }: { children: React.ReactNode }) {
  // A panel's content is plain markup, not menu nodes.
  const content = <InMenu.Provider value={false}>{children}</InMenu.Provider>
  if (!React.useContext(InMenu)) return content
  return (
    <Header
      role="presentation"
      onKeyDown={stopMenuKeys}
      onKeyUp={stopMenuKeys}
      // The menu moves focus to its first item when focus enters it.
      onFocus={event => event.stopPropagation()}
    >
      {content}
    </Header>
  )
}

export {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPanel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
}
