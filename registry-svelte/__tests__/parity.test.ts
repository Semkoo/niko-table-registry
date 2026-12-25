/**
 * What Vue has that Svelte does not. A name in `NOT_YET` that Svelte has by now
 * fails, so the lists only shrink.
 */
import { existsSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import { expect, it } from "vitest"
import * as frameworks from "@/data/frameworks"

const root = resolve(import.meta.dirname, "../..")
const itemsOf = (file: string): string[] =>
  JSON.parse(readFileSync(resolve(root, file), "utf8")).items.map(
    (item: { name: string }) => item.name,
  )

const NOT_YET = {
  items: [
    "backlog-table",
    "customers-table",
    "data-table-aside",
    "data-table-clear-filter",
    "data-table-column-auto-fit",
    "data-table-column-date-filter",
    "data-table-column-dnd",
    "data-table-column-faceted-filter",
    "data-table-column-group",
    "data-table-column-hide",
    "data-table-column-pin",
    "data-table-column-resize",
    "data-table-column-sizing-persistence",
    "data-table-column-slider-filter",
    "data-table-date-filter",
    "data-table-dnd-list",
    "data-table-export-button",
    "data-table-faceted-filter",
    "data-table-field-list",
    "data-table-filter-menu",
    "data-table-filter-prompt",
    "data-table-filter-prompt-web-llm",
    "data-table-filter-rules",
    "data-table-grid",
    "data-table-grid-changes",
    "data-table-inline-filter",
    "data-table-row-dnd",
    "data-table-search-filter",
    "data-table-selection-bar",
    "data-table-slider-filter",
    "data-table-sort-menu",
    "data-table-view-dnd-menu",
    "data-table-view-menu",
    "data-table-virtualized",
    "data-table-virtualized-column-dnd",
    "data-table-virtualized-row-dnd",
    "inventory-grid",
    "invoices-table",
    "orders-table",
    "request-logs-table",
    "shipments-table",
    "team-table",
    "tickets-table",
    "transactions-table",
  ],
  /** React's page, as in `vuePages`. */
  pages: [
    "/data-grid/api",
    "/data-grid/introduction",
    "/data-grid/overview/components",
    "/examples/advanced-inline-table",
    "/examples/advanced-nuqs-table",
    "/examples/advanced-table",
    "/examples/aside-table",
    "/examples/basic-grid",
    "/examples/basic-table",
    "/examples/cell-types-grid",
    "/examples/column-dnd-table",
    "/examples/column-pinning-table",
    "/examples/column-resize-table",
    "/examples/composed-grid",
    "/examples/drizzle-orm",
    "/examples/drizzle-orm-nuqs",
    "/examples/dynamic-columns-grid",
    "/examples/faceted-filter-table",
    "/examples/filter-prompt-table",
    "/examples/grouping-table",
    "/examples/infinite-scroll-table",
    "/examples/infinite-scroll-virtualized-table",
    "/examples/inline-edit-table",
    "/examples/persistence-grid",
    "/examples/row-context-menu-table",
    "/examples/row-dnd-table",
    "/examples/row-expansion-table",
    "/examples/row-selection-table",
    "/examples/search-table",
    "/examples/server-side-grid",
    "/examples/server-side-nuqs-table",
    "/examples/server-side-table",
    "/examples/simple-table",
    "/examples/tree-table",
    "/examples/validation-grid",
    "/examples/virtualization-table",
    "/getting-started/installation",
    "/getting-started/introduction",
    "/getting-started/manual-installation",
    "/niko-table/overview/components",
    "/niko-table/overview/hooks",
  ],
}

it("has every install item Vue has, and no other", () => {
  const vue = itemsOf("registry.vue.json")
  const svelte = itemsOf("registry.svelte.json")
  expect(vue.filter(name => !svelte.includes(name)).sort()).toEqual(
    NOT_YET.items,
  )
  expect(svelte.filter(name => !vue.includes(name))).toEqual([])
})

it("has every page Vue has", () => {
  // No map, no pages yet.
  const { sveltePages = {} } = frameworks as {
    sveltePages?: Record<string, string>
  }
  const missing = Object.keys(frameworks.vuePages).filter(react => {
    const page = sveltePages[react]
    return (
      !page ||
      !["", "/index"].some(end =>
        existsSync(resolve(root, `src/content/docs${page}${end}.mdx`)),
      )
    )
  })
  expect(missing.sort()).toEqual(NOT_YET.pages)
})
