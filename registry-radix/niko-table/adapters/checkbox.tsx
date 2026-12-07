/**
 * Niko Table's checkbox primitive, Radix build. Takes `indeterminate` like the
 * Base UI source, so one example works on every base; Radix spells it
 * `checked="indeterminate"`.
 */
import * as React from "react"

import { Checkbox as RadixCheckbox } from "@/components/ui/checkbox"

function Checkbox({
  indeterminate,
  checked,
  ...props
}: React.ComponentProps<typeof RadixCheckbox> & {
  /** Shows the partly checked state; wins over `checked`. */
  indeterminate?: boolean
}) {
  return (
    <RadixCheckbox
      {...props}
      checked={indeterminate ? "indeterminate" : checked}
    />
  )
}

export { Checkbox }
