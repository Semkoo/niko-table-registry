/**
 * Niko Table's tooltip primitive: the members of the shadcn `tooltip` Niko Table
 * uses, re-exported under the same names. Niko Table imports overlays from
 * here, never from `@/components/ui/tooltip` directly, so a base whose
 * component has a different shape (React Aria) swaps only this file.
 */
import * as React from "react"

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger as RadixTooltipTrigger,
} from "@/components/ui/tooltip"

/*
 * Triggers take `render`, the Base UI spelling, so Niko Table writes one
 * source for every base. Radix has no `render`, so it becomes `asChild` on
 * the given element; children passed beside `render` become its children.
 */
function TooltipTrigger({
  render,
  children,
  ...props
}: Omit<React.ComponentProps<typeof RadixTooltipTrigger>, "asChild"> & {
  render?: React.ReactElement
}) {
  if (!render)
    return <RadixTooltipTrigger {...props}>{children}</RadixTooltipTrigger>
  return (
    <RadixTooltipTrigger asChild {...props}>
      {children === undefined
        ? render
        : React.cloneElement(render, undefined, children)}
    </RadixTooltipTrigger>
  )
}

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger }
