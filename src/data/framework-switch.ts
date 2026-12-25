/**
 * The docs' three frameworks: which one a page is for, and where the header's
 * switch leads. Browser tests check this file, and not the lists it reads.
 */
import {
  REACT_HOME,
  SVELTE_HOME,
  sveltePages,
  VUE_HOME,
  vuePages,
} from "./frameworks"
import { vueBlocks } from "./vue-blocks"

/** Vue's blocks, by themselves: they are no docs pages, and not in the sidebar. */
const VUE_BLOCKS = "/vue/blocks"
const vueTwins: Record<string, string> = {
  ...vuePages,
  "/blocks": VUE_BLOCKS,
  ...Object.fromEntries(
    vueBlocks.map(({ name }) => [`/blocks/${name}`, `${VUE_BLOCKS}/${name}`]),
  ),
}

export type Framework = "react" | "vue" | "svelte"

export const isVuePage = (path: string) => /^\/vue(\/|$)/.test(path)
export const isSveltePage = (path: string) => /^\/svelte(\/|$)/.test(path)
export const frameworkOf = (path: string): Framework =>
  isVuePage(path) ? "vue" : isSveltePage(path) ? "svelte" : "react"

/** Where the React | Vue | Svelte switch goes from a page. */
export function counterpart(path: string): Record<Framework, string> {
  const own = frameworkOf(path)
  const maps = { vue: vueTwins, svelte: sveltePages }
  const react =
    own === "react"
      ? path
      : Object.keys(maps[own]).find(key => maps[own][key] === path)
  // A block Vue does not have yet leads to the ones it has.
  const vueHome = react?.startsWith("/blocks/") ? VUE_BLOCKS : VUE_HOME
  return {
    react: react ?? REACT_HOME,
    vue: (react && vueTwins[react]) ?? vueHome,
    svelte: (react && sveltePages[react]) ?? SVELTE_HOME,
    [own]: path,
  }
}
