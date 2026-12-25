/**
 * The docs' three frameworks: which one a page is for, and where its links
 * and the header's switch lead. Browser tests check this file, and not the
 * lists it reads.
 */
import {
  REACT_HOME,
  SVELTE_HOME,
  sveltePages,
  VUE_HOME,
  vuePages,
} from "./frameworks"
import { vueBlocks } from "./vue-blocks"

export type Framework = "react" | "vue" | "svelte"

/** Vue's blocks, by themselves: they are no docs pages, and not in the sidebar. */
const VUE_BLOCKS = "/vue/blocks"
/** React page to its twin in each of the others. */
const twins: Record<Exclude<Framework, "react">, Record<string, string>> = {
  vue: {
    ...vuePages,
    "/blocks": VUE_BLOCKS,
    ...Object.fromEntries(
      vueBlocks.map(({ name }) => [`/blocks/${name}`, `${VUE_BLOCKS}/${name}`]),
    ),
  },
  svelte: sveltePages,
}

export const isVuePage = (path: string) => /^\/vue(\/|$)/.test(path)
export const isSveltePage = (path: string) => /^\/svelte(\/|$)/.test(path)
export const frameworkOf = (path: string): Framework =>
  isVuePage(path) ? "vue" : isSveltePage(path) ? "svelte" : "react"

/** A React page's address, or its twin's for a reader of another framework. */
export const pageFor = (framework: Framework, path: string) =>
  (framework !== "react" && twins[framework][path]) || path

/** Where the React | Vue | Svelte switch goes from a page. */
export function counterpart(path: string): Record<Framework, string> {
  const own = frameworkOf(path)
  const react =
    own === "react"
      ? path
      : Object.keys(twins[own]).find(key => twins[own][key] === path)
  // A block Vue does not have yet leads to the ones it has.
  const vueHome = react?.startsWith("/blocks/") ? VUE_BLOCKS : VUE_HOME
  return {
    react: react ?? REACT_HOME,
    vue: (react && twins.vue[react]) ?? vueHome,
    svelte: (react && twins.svelte[react]) ?? SVELTE_HOME,
    [own]: path,
  }
}
