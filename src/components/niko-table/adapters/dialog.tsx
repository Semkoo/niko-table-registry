/**
 * Adapter for shadcn's `dialog`: Niko Table's files import it from here, never
 * from `@/components/ui/dialog`. No install gets this file: the Base UI and
 * Radix builds write it into the call sites, React Aria and UI SDK swap it or
 * import shadcn's directly.
 */
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
}
