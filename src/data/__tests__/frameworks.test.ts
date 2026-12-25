import { existsSync } from "node:fs"
import { expect, it } from "vitest"
import { counterpart, isVuePage, pageFor, vuePages } from "@/data/frameworks"
import { reactSidebar, sidebar, vueSidebar } from "@/data/sidebar"
import { vueTarget } from "../../../scripts/vite-vue-tree.mjs"
import { buildBundle } from "../../../scripts/build-ai-bundle.mjs"

const hasPage = (path: string) =>
  ["", "/index"].some(end => existsSync(`src/content/docs${path}${end}.mdx`))

it("pairs a page with the same page for the other framework", () => {
  const pair = {
    react: "/examples/basic-table",
    vue: "/vue/examples/basic-table",
  }
  expect(counterpart(pair.react)).toEqual(pair)
  expect(counterpart(pair.vue)).toEqual(pair)
})

it("goes to the introduction when there is no such page", () => {
  expect(counterpart("/changelog").vue).toBe("/vue")
  expect(counterpart("/vue/nope").react).toBe("/getting-started/introduction")
})

it("pairs a block with its twin, and one without a twin with the Vue blocks", () => {
  const pair = {
    react: "/blocks/customers-table",
    vue: "/vue/blocks/customers-table",
  }
  expect(counterpart(pair.react)).toEqual(pair)
  expect(counterpart(pair.vue)).toEqual(pair)
  expect(counterpart("/blocks").vue).toBe("/vue/blocks")
  expect(counterpart("/vue/blocks").react).toBe("/blocks")
  expect(counterpart("/blocks/not-in-vue").vue).toBe("/vue/blocks")
})

it("only pairs pages that exist, and every Vue page in the sidebar", () => {
  for (const path of Object.entries(vuePages).flat())
    expect(hasPage(path), path).toBe(true)
  const slugs = JSON.stringify(sidebar).match(/"slug":"vue[^"]*"/g)!
  expect(slugs.map(slug => `/${slug.slice(8, -1)}`).sort()).toEqual(
    Object.values(vuePages).sort(),
  )
})

it("groups the Vue examples as the React ones", () => {
  const groups = (list: typeof vueSidebar, name: string) =>
    list
      .find(({ label }) => label === name)!
      .items.map(entry => [
        entry.label,
        "items" in entry ? entry.items.length : 0,
      ])
  for (const name of ["Examples", "Niko Grid Examples"])
    expect(groups(vueSidebar, name)).toEqual(groups(reactSidebar, name))
})

it("has a Vue page for every React docs page", () => {
  // One page for both frameworks.
  const shared = /^(changelog|contributing)/
  const slugs = [...JSON.stringify(reactSidebar).matchAll(/"slug":"([^"]+)"/g)]
    .map(match => match[1]!)
    .filter(slug => !shared.test(slug))
  expect(slugs.filter(slug => !vuePages[`/${slug}`])).toEqual([])
})

it("keeps a Vue reader in the Vue docs", () => {
  expect(pageFor(true, "/examples")).toBe("/vue/examples")
  expect(pageFor(true, "/contributing")).toBe("/contributing")
  expect(pageFor(false, "/examples")).toBe("/examples")
})

it("knows a Vue page by its address", () => {
  expect(["/vue", "/vue/installation"].every(isVuePage)).toBe(true)
  expect(["/", "/vuex", "/examples/vue"].some(isVuePage)).toBe(false)
})

it("keeps Vue out of Ask AI, whose answers are React", () => {
  const { docs, examples } = buildBundle()
  const urls = [...docs, ...examples].map(({ url }: { url: string }) => url)
  expect(urls.filter(isVuePage)).toEqual([])
})

it("gives the Vue tree its own components, and only the Vue tree", () => {
  const from = (importer: string) =>
    vueTarget("/repo", "@/components/ui/button", importer)
  expect(from("/repo/src/registry/vue/niko-table/a.vue")).toBe(
    "/repo/src/previews/vue/ui/button",
  )
  expect(from("/repo/src/registry/bases/base/a.tsx")).toBeUndefined()
})
