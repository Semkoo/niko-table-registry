import { createContext } from "svelte"

/** The three filter styles, named after the components that draw them. */
export type FilterMode = "faceted" | "menu" | "inline"

/** What is picked. Reading it outside a `Segmented` throws. */
export const [getSegmented, setSegmented] = createContext<{ value: string }>()
