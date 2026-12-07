/**
 * Adapter for shadcn's `select`: Niko Table's files import it from here, never
 * from `@/components/ui/select`. No install gets this file: the Base UI and
 * Radix builds write it into the call sites, React Aria and UI SDK swap it or
 * import shadcn's directly.
 */
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export { Select, SelectContent, SelectItem, SelectTrigger, SelectValue }
