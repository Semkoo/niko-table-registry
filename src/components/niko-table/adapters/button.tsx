/**
 * Adapter for shadcn's `button`: Niko Table's files import it from here, never
 * from `@/components/ui/button`. No install gets this file: the Base UI and
 * Radix builds write it into the call sites, React Aria and UI SDK swap it or
 * import shadcn's directly.
 */
import { Button, buttonVariants } from "@/components/ui/button"

export { Button, buttonVariants }
