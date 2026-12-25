import { vueBlocks } from "./vue-blocks"

/** The docs' three frameworks. The address decides which one a page is for. */
const REACT_HOME = "/getting-started/introduction"
const VUE_HOME = "/vue"
const SVELTE_HOME = "/svelte"

/** React page to the Vue page about the same thing. */
export const vuePages: Record<string, string> = {
  [REACT_HOME]: VUE_HOME,
  "/getting-started/installation": "/vue/installation",
  "/getting-started/manual-installation": "/vue/manual-installation",
  "/niko-table/overview/components": "/vue/components",
  "/niko-table/overview/hooks": "/vue/api",
  "/examples/simple-table": "/vue/examples/simple-table",
  "/examples/basic-table": "/vue/examples/basic-table",
  "/examples/search-table": "/vue/examples/search-table",
  "/examples/row-selection-table": "/vue/examples/row-selection-table",
  "/examples/faceted-filter-table": "/vue/examples/faceted-filter-table",
  "/examples/advanced-table": "/vue/examples/advanced-table",
  "/examples/advanced-inline-table": "/vue/examples/advanced-inline-table",
  "/examples/row-expansion-table": "/vue/examples/row-expansion-table",
  "/examples/tree-table": "/vue/examples/tree-table",
  "/examples/grouping-table": "/vue/examples/grouping-table",
  "/examples/row-context-menu-table": "/vue/examples/row-context-menu-table",
  "/examples/inline-edit-table": "/vue/examples/inline-edit-table",
  "/examples/infinite-scroll-table": "/vue/examples/infinite-scroll-table",
  "/examples/virtualization-table": "/vue/examples/virtualization-table",
  "/examples/infinite-scroll-virtualized-table":
    "/vue/examples/infinite-scroll-virtualized-table",
  "/examples/row-dnd-table": "/vue/examples/row-dnd-table",
  "/examples/column-dnd-table": "/vue/examples/column-dnd-table",
  "/examples/column-pinning-table": "/vue/examples/column-pinning-table",
  "/examples/column-resize-table": "/vue/examples/column-resize-table",
  "/examples/aside-table": "/vue/examples/aside-table",
  "/examples/server-side-table": "/vue/examples/server-side-table",
  "/examples/advanced-nuqs-table": "/vue/examples/advanced-url-table",
  "/examples/server-side-nuqs-table": "/vue/examples/server-side-url-table",
  "/examples/drizzle-orm": "/vue/examples/drizzle-orm",
  "/examples/drizzle-orm-nuqs": "/vue/examples/drizzle-orm-url",
  "/examples/filter-prompt-table": "/vue/examples/filter-prompt-table",
  "/examples/basic-grid": "/vue/examples/basic-grid",
  "/examples/cell-types-grid": "/vue/examples/cell-types-grid",
  "/examples/composed-grid": "/vue/examples/composed-grid",
  "/examples/dynamic-columns-grid": "/vue/examples/dynamic-columns-grid",
  "/examples/persistence-grid": "/vue/examples/persistence-grid",
  "/examples/server-side-grid": "/vue/examples/server-side-grid",
  "/examples/validation-grid": "/vue/examples/validation-grid",
  "/data-grid/introduction": "/vue/data-grid/introduction",
  "/data-grid/overview/components": "/vue/data-grid/components",
  "/data-grid/api": "/vue/data-grid/api",
}

/** React page to the Svelte page about the same thing. */
export const sveltePages: Record<string, string> = {
  [REACT_HOME]: SVELTE_HOME,
  "/getting-started/installation": "/svelte/installation",
  "/examples/simple-table": "/svelte/examples/simple-table",
  "/examples/basic-table": "/svelte/examples/basic-table",
  "/examples/row-expansion-table": "/svelte/examples/row-expansion-table",
  "/examples/tree-table": "/svelte/examples/tree-table",
  "/examples/grouping-table": "/svelte/examples/grouping-table",
  "/examples/row-context-menu-table": "/svelte/examples/row-context-menu-table",
  "/examples/inline-edit-table": "/svelte/examples/inline-edit-table",
  "/examples/infinite-scroll-table": "/svelte/examples/infinite-scroll-table",
  "/examples/virtualization-table": "/svelte/examples/virtualization-table",
  "/examples/infinite-scroll-virtualized-table":
    "/svelte/examples/infinite-scroll-virtualized-table",
}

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
