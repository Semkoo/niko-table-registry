/**
 * Adapter for shadcn's `popover`: Niko Table's files import it from here, never
 * from `@/components/ui/popover`. No install gets this file: the Base UI and
 * Radix builds write it into the call sites, React Aria and UI SDK swap it or
 * import shadcn's directly.
 */
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

export { Popover, PopoverContent, PopoverTrigger }
