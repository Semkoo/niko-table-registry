import { vueBlocks } from "./vue-blocks"

/** The docs' two frameworks. The address decides which one a page is for. */
const REACT_HOME = "/getting-started/introduction"
const VUE_HOME = "/vue"

/** React page to the Vue page about the same thing. */
export const vuePages: Record<string, string> = {
  [REACT_HOME]: VUE_HOME,
  "/getting-started/installation": "/vue/installation",
  "/getting-started/manual-installation": "/vue/manual-installation",
  "/niko-table/overview/components": "/vue/components",
  "/niko-table/overview/hooks": "/vue/api",
  "/examples": "/vue/examples",
  "/data-grid/examples": "/vue/data-grid/examples",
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

/** The blocks, by themselves: they are no docs pages, and not in the sidebar. */
const VUE_BLOCKS = "/vue/blocks"
const pages: Record<string, string> = {
  ...vuePages,
  "/blocks": VUE_BLOCKS,
  ...Object.fromEntries(
    vueBlocks.map(({ name }) => [`/blocks/${name}`, `${VUE_BLOCKS}/${name}`]),
  ),
}

export const isVuePage = (path: string) => /^\/vue(\/|$)/.test(path)

/** A React page's address, or its Vue twin's for a reader of the Vue docs. */
export const pageFor = (isVue: boolean, path: string) =>
  (isVue && pages[path]) || path

/** Where the React | Vue switch goes from a page. */
export function counterpart(path: string): { react: string; vue: string } {
  if (isVuePage(path)) {
    const react = Object.keys(pages).find(key => pages[key] === path)
    return { react: react ?? REACT_HOME, vue: path }
  }
  // A block Vue does not have yet leads to the ones it has.
  const home = path.startsWith("/blocks/") ? VUE_BLOCKS : VUE_HOME
  return { react: path, vue: pages[path] ?? home }
}
