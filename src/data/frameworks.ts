import { vueBlocks } from "./vue-blocks"

/** The docs' two frameworks. The address decides which one a page is for. */
const REACT_HOME = "/getting-started/introduction"
const VUE_HOME = "/vue"

/** React page to the Vue page about the same thing. */
export const vuePages: Record<string, string> = {
  [REACT_HOME]: VUE_HOME,
  ...Object.fromEntries(
    [
      "/getting-started/installation",
      "/getting-started/manual-installation",
      "/getting-started/components",
      "/getting-started/table-or-grid",
      "/getting-started/performance",
      "/getting-started/testing",
      "/getting-started/faq",
      "/getting-started/skills",
      "/niko-table/introduction",
      "/niko-table/components",
      "/niko-table/overview/components",
      "/niko-table/overview/core",
      "/niko-table/overview/filters",
      "/niko-table/overview/lib",
      "/niko-table/overview/types",
      "/niko-table/overview/config",
      "/examples",
      "/examples/simple-table",
      "/examples/basic-table",
      "/examples/search-table",
      "/examples/row-selection-table",
      "/examples/faceted-filter-table",
      "/examples/advanced-table",
      "/examples/advanced-inline-table",
      "/examples/row-expansion-table",
      "/examples/tree-table",
      "/examples/grouping-table",
      "/examples/row-context-menu-table",
      "/examples/inline-edit-table",
      "/examples/infinite-scroll-table",
      "/examples/virtualization-table",
      "/examples/infinite-scroll-virtualized-table",
      "/examples/row-dnd-table",
      "/examples/column-dnd-table",
      "/examples/column-pinning-table",
      "/examples/column-resize-table",
      "/examples/aside-table",
      "/examples/server-side-table",
      "/examples/drizzle-orm",
      "/examples/filter-prompt-table",
      "/examples/basic-grid",
      "/examples/cell-types-grid",
      "/examples/composed-grid",
      "/examples/dynamic-columns-grid",
      "/examples/persistence-grid",
      "/examples/server-side-grid",
      "/examples/validation-grid",
      "/data-grid/introduction",
      "/data-grid/overview/components",
      "/data-grid/overview/core",
      "/data-grid/overview/filters",
      "/data-grid/overview/lib",
      "/data-grid/overview/types",
      "/data-grid/overview/config",
      "/data-grid/api",
      "/data-grid/examples",
    ].map(path => [path, `/vue${path}`]),
  ),
  // Vue has its own word, or its own way to keep state in the URL.
  "/niko-table/overview/hooks": "/vue/niko-table/overview/composables",
  "/data-grid/overview/hooks": "/vue/data-grid/overview/composables",
  "/examples/advanced-nuqs-table": "/vue/examples/advanced-url-table",
  "/examples/server-side-nuqs-table": "/vue/examples/server-side-url-table",
  "/examples/drizzle-orm-nuqs": "/vue/examples/drizzle-orm-url",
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
