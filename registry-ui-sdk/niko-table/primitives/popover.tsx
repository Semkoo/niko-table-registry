"use client"

/**
 * Niko Table's popover primitive, UI SDK build: shadcn's UI SDK popover, with
 * the content held at its closed style until it unmounts.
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
  ...props
}: React.ComponentProps<typeof PopoverContentPrimitive>) {
  // shadcn's UI SDK popover fades out without `fill-mode-forwards`, so the
  // content shows again at full opacity for a frame before it unmounts.
  return (
    <PopoverContentPrimitive
      {...props}
      className={cn("data-closed:fill-mode-forwards", className)}
    />
  )
}

export { Popover, PopoverContent, PopoverTrigger }
