/**
 * Adapter for shadcn's `calendar`: Niko Table's files import it from here, never
 * from `@/components/ui/calendar`. No install gets this file: the Base UI and
 * Radix builds write it into the call sites, React Aria and UI SDK swap it or
 * import shadcn's directly.
 */
import { Calendar } from "@/components/ui/calendar"

export { Calendar }
