/**
 * Internal to Niko Table (this base only). In your own code import from
 * `@/components/ui/`. Code copied from a Niko Table example keeps its imports.
 *
 * Niko Table's checkbox adapter, UI SDK build (experimental). Takes
 * `indeterminate` like the Base UI source, so one example works on every
 * base; UI SDK spells it `checked="indeterminate"`.
 */
import * as React from "react"

import { Checkbox as UiSdkCheckbox } from "@/components/ui/checkbox"

function Checkbox({
  indeterminate,
  checked,
  ...props
}: React.ComponentProps<typeof UiSdkCheckbox> & {
  /** Shows the partly checked state; wins over `checked`. */
  indeterminate?: boolean
}) {
  return (
    <UiSdkCheckbox
      {...props}
      checked={indeterminate ? "indeterminate" : checked}
    />
  )
}

export { Checkbox }
