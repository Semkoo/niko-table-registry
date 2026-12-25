/**
 * Svelte has the install items and the docs pages that Vue has, but for the
 * pages in `svelteNotYet`. One that is there by now fails, so that list only
 * shrinks.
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

it("has every install item Vue has, and no other", () => {
  const vue = itemsOf("registry.vue.json")
  const svelte = itemsOf("registry.svelte.json")
  expect(svelte.sort()).toEqual(vue.sort())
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
