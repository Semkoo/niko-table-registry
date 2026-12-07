/**
 * Adapter for shadcn's `tooltip`: Niko Table's files import it from here, never
 * from `@/components/ui/tooltip`. No install gets this file: the Base UI and
 * Radix builds write it into the call sites, React Aria and UI SDK swap it or
 * import shadcn's directly.
 */
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger }
