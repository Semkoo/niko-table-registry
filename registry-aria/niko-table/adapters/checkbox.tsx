"use client"

/**
 * Internal to Niko Table (this base only). In your own code import from
 * `@/components/ui/`. Code copied from a Niko Table example keeps its imports.
 *
 * Niko Table's checkbox adapter, React Aria build. Radix-shaped API
 * (`checked` incl. "indeterminate", `onCheckedChange`, `disabled`) plus Base
 * UI's `indeterminate` on top of
 * the React Aria shadcn `Checkbox`.
 */
import * as React from "react"

import { Checkbox as CheckboxPrimitive } from "@/components/ui/checkbox"

function Checkbox({
  checked,
  indeterminate,
  defaultChecked,
  onCheckedChange,
  disabled,
  tabIndex,
  ...props
}: Omit<
  React.ComponentProps<typeof CheckboxPrimitive>,
  | "isSelected"
  | "defaultSelected"
  | "isIndeterminate"
  | "onChange"
  | "isDisabled"
> & {
  checked?: boolean | "indeterminate"
  /** Shows the partly checked state, like the Base UI source. */
  indeterminate?: boolean
  defaultChecked?: boolean
  onCheckedChange?: (checked: boolean) => void
  disabled?: boolean
  /** -1 takes the checkbox out of the tab order (e.g. inside a grid cell). */
  tabIndex?: number
}) {
  return (
    <CheckboxPrimitive
      {...props}
      excludeFromTabOrder={tabIndex === -1}
      isSelected={checked === undefined ? undefined : checked === true}
      isIndeterminate={indeterminate || checked === "indeterminate"}
      defaultSelected={defaultChecked}
      onChange={onCheckedChange}
      isDisabled={disabled}
    />
  )
}

export { Checkbox }
