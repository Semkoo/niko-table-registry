/** Which pages are about the same thing. `framework-switch.ts` reads the lists. */
export const REACT_HOME = "/getting-started/introduction"
export const VUE_HOME = "/vue"
export const SVELTE_HOME = "/svelte"

/** React's pages whose twins have the same address, after `/vue` or `/svelte`. */
const SAME = [
  "/getting-started/installation",
  "/getting-started/manual-installation",
  "/getting-started/components",
  "/getting-started/table-or-grid",
  "/getting-started/performance",
  "/getting-started/testing",
  "/getting-started/faq",
  "/getting-started/skills",
  "/niko-table/introduction",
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
]

/** React page to its twin, for a framework with its own word for hooks. */
const twins = (home: string, hooks: string): Record<string, string> => ({
  [REACT_HOME]: home,
  ...Object.fromEntries(SAME.map(path => [path, home + path])),
  "/niko-table/overview/hooks": `${home}/niko-table/overview/${hooks}`,
  "/data-grid/overview/hooks": `${home}/data-grid/overview/${hooks}`,
  // nuqs is for React: the others keep state in the URL their own way.
  "/examples/advanced-nuqs-table": `${home}/examples/advanced-url-table`,
  "/examples/server-side-nuqs-table": `${home}/examples/server-side-url-table`,
  "/examples/drizzle-orm-nuqs": `${home}/examples/drizzle-orm-url`,
})

/** React page to the Vue page about the same thing. */
export const vuePages = twins(VUE_HOME, "composables")

/** React's pages with no Svelte twin yet. This list only shrinks. */
export const svelteNotYet = [
  "/data-grid/api",
  "/data-grid/examples",
  "/data-grid/introduction",
  "/data-grid/overview/components",
  "/data-grid/overview/config",
  "/data-grid/overview/core",
  "/data-grid/overview/filters",
  "/data-grid/overview/hooks",
  "/data-grid/overview/lib",
  "/data-grid/overview/types",
  "/examples/advanced-nuqs-table",
  "/examples/basic-grid",
  "/examples/cell-types-grid",
  "/examples/composed-grid",
  "/examples/drizzle-orm",
  "/examples/drizzle-orm-nuqs",
  "/examples/dynamic-columns-grid",
  "/examples/persistence-grid",
  "/examples/server-side-grid",
  "/examples/server-side-nuqs-table",
  "/examples/server-side-table",
  "/examples/validation-grid",
  "/getting-started/components",
  "/getting-started/faq",
  "/getting-started/manual-installation",
  "/getting-started/performance",
  "/getting-started/skills",
  "/getting-started/table-or-grid",
  "/getting-started/testing",
  "/niko-table/introduction",
  "/niko-table/overview/config",
  "/niko-table/overview/core",
  "/niko-table/overview/filters",
  "/niko-table/overview/lib",
  "/niko-table/overview/types",
]

/** React page to the Svelte page about the same thing. */
export const sveltePages = Object.fromEntries(
  Object.entries(twins(SVELTE_HOME, "functions")).filter(
    ([page]) => !svelteNotYet.includes(page),
  ),
)
