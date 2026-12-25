/** Which pages are about the same thing. `framework-switch.ts` reads the lists. */
export const REACT_HOME = "/getting-started/introduction"
export const VUE_HOME = "/vue"
export const SVELTE_HOME = "/svelte"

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
  "/niko-table/overview/components": "/svelte/components",
  "/niko-table/overview/hooks": "/svelte/api",
  "/examples/simple-table": "/svelte/examples/simple-table",
  "/examples/basic-table": "/svelte/examples/basic-table",
  "/examples/search-table": "/svelte/examples/search-table",
  "/examples/row-selection-table": "/svelte/examples/row-selection-table",
  "/examples/faceted-filter-table": "/svelte/examples/faceted-filter-table",
  "/examples/aside-table": "/svelte/examples/aside-table",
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
