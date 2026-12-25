/**
 * What React has that Vue does not. `NOT_YET` is the work left: a name in it
 * that Vue has by now fails, so the list only shrinks. `NEVER` says why.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { resolve } from "node:path"
import { expect, it } from "vitest"
import { vuePages } from "@/data/frameworks"

const root = resolve(import.meta.dirname, "../..")
const itemsOf = (file: string): string[] =>
  JSON.parse(readFileSync(resolve(root, file), "utf8")).items.map(
    (item: { name: string }) => item.name,
  )

const NEVER: Record<string, string> = {
  "data-table-ui": "DataTable renders its own scroll box and table",
}
const NOT_YET = {
  items: [
    "backlog-table",
    "customers-table",
    "data-table-aside",
    "data-table-column-auto-fit",
    "data-table-column-date-filter",
    "data-table-column-dnd",
    "data-table-column-group",
    "data-table-column-pin",
    "data-table-column-resize",
    "data-table-column-sizing-persistence",
    "data-table-column-slider-filter",
    "data-table-date-filter",
    "data-table-export-button",
    "data-table-filter-menu",
    "data-table-filter-prompt",
    "data-table-filter-prompt-web-llm",
    "data-table-grid",
    "data-table-grid-changes",
    "data-table-inline-filter",
    "data-table-row-dnd",
    "data-table-slider-filter",
    "data-table-sort-menu",
    "data-table-view-dnd-menu",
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
  examples: [
    "advanced-inline-table",
    "advanced-nuqs-table",
    "advanced-table",
    "aside-table",
    "basic-grid",
    "cell-types-grid",
    "column-dnd-table",
    "column-pinning-table",
    "column-resize-table",
    "composed-grid",
    "drizzle-orm",
    "drizzle-orm-nuqs",
    "dynamic-columns-grid",
    "filter-prompt-table",
    "grouping-table",
    "infinite-scroll-table",
    "infinite-scroll-virtualized-table",
    "inline-edit-table",
    "persistence-grid",
    "row-context-menu-table",
    "row-dnd-table",
    "row-expansion-table",
    "server-side-grid",
    "server-side-nuqs-table",
    "server-side-table",
    "tree-table",
    "validation-grid",
    "virtualization-table",
  ],
}

it("has every install item React has", () => {
  const vue = new Set(itemsOf("registry.vue.json"))
  const missing = itemsOf("registry.json").filter(
    name => !vue.has(name) && !(name in NEVER),
  )
  expect(missing.toSorted()).toEqual(NOT_YET.items)
})

it("has every example page React has", () => {
  const missing = readdirSync(resolve(root, "src/content/docs/examples"))
    .map(file => file.replace(".mdx", ""))
    .filter(name => name !== "index")
    .filter(name => {
      const page = vuePages[`/examples/${name}`]
      return !page || !existsSync(resolve(root, `src/content/docs${page}.mdx`))
    })
  expect(missing.toSorted()).toEqual(NOT_YET.examples)
})
