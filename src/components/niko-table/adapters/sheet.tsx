/**
 * Adapter for shadcn's `sheet`: Niko Table's files import it from here, never
 * from `@/components/ui/sheet`. No install gets this file: the Base UI and
 * Radix builds write it into the call sites, React Aria and UI SDK swap it or
 * import shadcn's directly.
 */
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
}
