/**
 * Adapter for shadcn's `checkbox`: Niko Table's files import it from here, never
 * from `@/components/ui/checkbox`. No install gets this file: the Base UI and
 * Radix builds write it into the call sites, React Aria and UI SDK swap it or
 * import shadcn's directly.
 */
import { Checkbox } from "@/components/ui/checkbox"

export { Checkbox }
