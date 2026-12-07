"use client"

/**
 * Internal to Niko Table (this base only). In your own code import from
 * `@/components/ui/`. Code copied from a Niko Table example keeps its imports.
 *
 * Niko Table's tooltip adapter, UI SDK build. UI SDK has no
 * `TooltipProvider` (tooltips group on their own); each `Tooltip` takes a
 * `delay`. Ours only carries the provider's delay to each `Tooltip` through
 * context. Trigger and content are UI SDK's shadcn tooltip.
 */
import * as React from "react"

import {
  Tooltip as TooltipRoot,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

const TooltipDelayContext = React.createContext<number | undefined>(undefined)

/** Carries the delay (Base UI `delay` or Radix `delayDuration`) to each Tooltip. */
function TooltipProvider({
  delay,
  delayDuration,
  children,
}: {
  delay?: number
  /** Radix name; accepted so a spread of both typechecks. */
  delayDuration?: number
  children?: React.ReactNode
}) {
  return (
    <TooltipDelayContext.Provider value={delay ?? delayDuration}>
      {children}
    </TooltipDelayContext.Provider>
  )
}

function Tooltip({
  delay,
  ...props
}: React.ComponentProps<typeof TooltipRoot>) {
  const providerDelay = React.useContext(TooltipDelayContext)
  // Leave `delay` out when neither is set, so shadcn's default applies.
  const resolved = delay ?? providerDelay
  return (
    <TooltipRoot
      {...props}
      {...(resolved === undefined ? {} : { delay: resolved })}
    />
  )
}

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger }
