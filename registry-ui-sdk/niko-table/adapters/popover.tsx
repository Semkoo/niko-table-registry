"use client"

/**
 * Internal to Niko Table (this base only). In your own code import from
 * `@/components/ui/`. Code copied from a Niko Table example keeps its imports.
 *
 * Niko Table's popover adapter, UI SDK build: shadcn's UI SDK popover, with
 * the content rendered into `document.body` and held at its closed style
 * until it unmounts.
 */
import * as React from "react"

import {
  Popover,
  PopoverContent as PopoverContentPrimitive,
  PopoverTrigger,
} from "@/components/ui/popover"
import { cn } from "@/lib/utils"

function PopoverContent({
  className,
  container,
  ...props
}: React.ComponentProps<typeof PopoverContentPrimitive>) {
  return (
    <PopoverContentPrimitive
      {...props}
      // UI SDK renders popups in place. In a table header or cell the content
      // would take the cell's styles (a calendar's caption moves to the
      // bottom), so it goes to the body.
      container={
        container ?? (typeof document === "undefined" ? null : document.body)
      }
      // shadcn's UI SDK popover fades out without `fill-mode-forwards`, so the
      // content shows again at full opacity for a frame before it unmounts.
      className={cn("data-closed:fill-mode-forwards", className)}
    />
  )
}

export { Popover, PopoverContent, PopoverTrigger }
