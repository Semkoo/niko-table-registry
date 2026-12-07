"use client"

/**
 * Internal to Niko Table (this base only). In your own code import from
 * `@/components/ui/`. Code copied from a Niko Table example keeps its imports.
 *
 * Niko Table's button adapter, React Aria build: shadcn's React Aria
 * `Button` behind the `Button` API Niko Table calls it with (native
 * `<button>` props, `variant`, `size`, and Base UI's `render`).
 *
 * - `onClick` goes to React Aria's `onClick`, its alias of `onPress`: a real
 *   MouseEvent on click and a synthesized click for keyboard and screen-reader
 *   presses, so `stopPropagation()` / `shiftKey` keep working.
 * - `disabled` becomes `isDisabled`.
 * - Everything else (title, tabIndex, role, aria-*, key and mouse handlers) goes
 *   on the `<button>` through React Aria's `render`, as on a native button.
 *   React Aria's Button would drop those attributes and stop key events.
 *
 * Overlay triggers (`PopoverTrigger render` and the rest) hand their press to
 * this button, so a trigger's `render` element must be this Button (or
 * shadcn's), as with shadcn's own React Aria triggers.
 */
import * as React from "react"
import { mergeProps } from "react-aria"
import type { VariantProps } from "class-variance-authority"

import {
  Button as ButtonPrimitive,
  buttonVariants,
} from "@/components/ui/button"
import { cn } from "@/lib/utils"

type OnPressClick = React.ComponentProps<typeof ButtonPrimitive>["onClick"]

function Button({
  className,
  variant = "default",
  size = "default",
  render: renderProp,
  asChild,
  children: childrenProp,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    render?: React.ReactElement
    /** @deprecated Pass `render` instead. Still works as before. */
    asChild?: boolean
  }) {
  // `asChild` (the old spelling): the child element is the button.
  const legacy = asChild && React.isValidElement(childrenProp)
  const render = legacy ? childrenProp : renderProp
  const children = legacy ? undefined : childrenProp
  if (render) {
    const element = render as React.ReactElement<
      React.HTMLAttributes<HTMLElement>
    >
    // `render` is the button (e.g. a link styled as one); its own handlers and
    // refs compose with the button's, and `children` go inside it when given.
    return React.cloneElement(
      element,
      {
        ...mergeProps(element.props, { "data-slot": "button" }, props),
        className: cn(
          buttonVariants({ variant, size }),
          className,
          element.props.className,
        ),
      } as React.HTMLAttributes<HTMLElement>,
      ...(children === undefined ? [] : [children]),
    )
  }

  const { ref, id, type, slot, disabled, onClick, onMouseDown, ...native } =
    props
  return (
    <ButtonPrimitive
      ref={ref}
      id={id}
      type={type}
      slot={slot}
      variant={variant}
      size={size}
      className={className}
      isDisabled={disabled}
      onClick={onClick as OnPressClick}
      render={domProps => (
        <button
          {...mergeProps(domProps, native)}
          onMouseDown={event => {
            // React Aria's press handler stops every left mousedown; a native
            // button lets it bubble (the grid selects cells on mousedown).
            event.stopPropagation = () => {}
            domProps.onMouseDown?.(event)
            delete (event as Partial<typeof event>).stopPropagation
            onMouseDown?.(event)
          }}
        />
      )}
    >
      {children}
    </ButtonPrimitive>
  )
}

export { Button, buttonVariants }
