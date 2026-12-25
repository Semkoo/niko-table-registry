import { existsSync } from "node:fs"
import { expect, it } from "vitest"
import { counterpart, isSveltePage, isVuePage } from "@/data/framework-switch"
import { sveltePages, vuePages } from "@/data/frameworks"
import { sidebar } from "@/data/sidebar"
import { vueTarget } from "../../../scripts/vite-vue-tree.mjs"
import { buildBundle } from "../../../scripts/build-ai-bundle.mjs"

const hasPage = (path: string) =>
  ["", "/index"].some(end => existsSync(`src/content/docs${path}${end}.mdx`))

it.each(["react", "vue", "svelte"] as const)(
  "leads from a %s page to the same page for the others",
  from => {
    const pages = {
      react: "/examples/basic-table",
      vue: "/vue/examples/basic-table",
      svelte: "/svelte/examples/basic-table",
    }
    expect(counterpart(pages[from])).toEqual(pages)
  },
)

it("goes to a framework's home when there is no such page", () => {
  const homes = {
    react: "/getting-started/introduction",
    vue: "/vue",
    svelte: "/svelte",
  }
  for (const home of Object.values(homes))
    expect(counterpart(home)).toEqual(homes)
  for (const [name, path] of [
    ["react", "/getting-started/skills"],
    ["vue", "/vue/nope"],
    ["svelte", "/svelte/nope"],
  ] as const)
    expect(counterpart(path)).toEqual({ ...homes, [name]: path })
})

it("pairs a block with its twin, and one without a twin with the Vue blocks", () => {
  const pair = {
    react: "/blocks/customers-table",
    vue: "/vue/blocks/customers-table",
  }
  expect(counterpart(pair.react)).toMatchObject(pair)
  expect(counterpart(pair.vue)).toMatchObject(pair)
  expect(counterpart("/blocks").vue).toBe("/vue/blocks")
  expect(counterpart("/vue/blocks").react).toBe("/blocks")
  expect(counterpart("/blocks/not-in-vue").vue).toBe("/vue/blocks")
})

it.each([
  ["vue", vuePages],
  ["svelte", sveltePages],
])(
  "only pairs pages that exist, and every %s page in the sidebar",
  (name, pages) => {
    for (const path of Object.entries(pages).flat())
      expect(hasPage(path), path).toBe(true)
    const slugs = JSON.stringify(sidebar).match(
      new RegExp(`"slug":"${name}[^"]*"`, "g"),
    )!
    expect(slugs.map(slug => `/${slug.slice(8, -1)}`).sort()).toEqual(
      Object.values(pages).sort(),
    )
  },
)

it("knows a page's framework by its address", () => {
  expect(["/vue", "/vue/installation"].every(isVuePage)).toBe(true)
  expect(["/", "/vuex", "/examples/vue", "/svelte"].some(isVuePage)).toBe(false)
  expect(["/svelte", "/svelte/installation"].every(isSveltePage)).toBe(true)
  expect(
    ["/", "/sveltekit", "/examples/svelte", "/vue"].some(isSveltePage),
  ).toBe(false)
})

it("keeps Vue and Svelte out of Ask AI, whose answers are React", () => {
  const { docs, examples } = buildBundle()
  const urls = [...docs, ...examples].map(({ url }: { url: string }) => url)
  expect(urls.filter(url => isVuePage(url) || isSveltePage(url))).toEqual([])
})

it("gives the Vue tree its own components, and only the Vue tree", () => {
  const from = (importer: string) =>
    vueTarget("/repo", "@/components/ui/button", importer)
  expect(from("/repo/src/registry/vue/niko-table/a.vue")).toBe(
    "/repo/src/previews/vue/ui/button",
  )
  expect(from("/repo/src/registry/bases/base/a.tsx")).toBeUndefined()
})
