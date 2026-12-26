import type { InjectionKey, Ref } from "vue"

/** The three filter styles, named after the components that draw them. */
export type FilterMode = "faceted" | "menu" | "inline"

export const segmentedKey: InjectionKey<Ref<string>> = Symbol("Segmented")
