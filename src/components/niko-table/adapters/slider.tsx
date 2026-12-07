/**
 * Adapter for shadcn's `slider`: Niko Table's files import it from here, never
 * from `@/components/ui/slider`. No install gets this file: the Base UI and
 * Radix builds write it into the call sites, React Aria and UI SDK swap it or
 * import shadcn's directly.
 */
import { Slider } from "@/components/ui/slider"

export { Slider }
