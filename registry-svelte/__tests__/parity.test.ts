/**
 * What Vue has that Svelte does not: `NOT_YET` for install items, and
 * `svelteNotYet` for docs pages. A name that Svelte has by now fails, so the
 * lists only shrink.
 */
import { existsSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import { expect, it } from "vitest"
import { svelteNotYet, vuePages } from "@/data/frameworks"

const root = resolve(import.meta.dirname, "../..")
const itemsOf = (file: string): string[] =>
  JSON.parse(readFileSync(resolve(root, file), "utf8")).items.map(
    (item: { name: string }) => item.name,
  )

const NOT_YET = {
  items: [
    "backlog-table",
    "customers-table",
    "data-table-grid",
    "data-table-grid-changes",
    "inventory-grid",
    "invoices-table",
    "orders-table",
    "request-logs-table",
    "shipments-table",
    "team-table",
    "tickets-table",
    "transactions-table",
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
  const missing = Object.entries(vuePages)
    .filter(([, page]) => {
      const twin = page
        .replace("/vue", "/svelte")
        .replace("composables", "functions")
      return !["", "/index"].some(end =>
        existsSync(resolve(root, `src/content/docs${twin}${end}.mdx`)),
      )
    })
    .map(([react]) => react)
  expect(missing.sort()).toEqual([...svelteNotYet].sort())
})
