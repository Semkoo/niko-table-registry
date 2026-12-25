import { existsSync, readFileSync } from "node:fs"
import { expect, it } from "vitest"
import {
  counterpart,
  isSveltePage,
  isVuePage,
  pageFor,
} from "@/data/framework-switch"
import { svelteNotYet, sveltePages, vuePages } from "@/data/frameworks"
import {
  reactSidebar,
  sidebar,
  svelteSidebar,
  vueSidebar,
} from "@/data/sidebar"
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
    ["react", "/changelog"],
    ["vue", "/vue/nope"],
    ["svelte", "/svelte/nope"],
  ] as const)
    expect(counterpart(path)).toEqual({ ...homes, [name]: path })
})

it("pairs a block with its twins, and one without a twin with the other blocks", () => {
  const pair = {
    react: "/blocks/customers-table",
    vue: "/vue/blocks/customers-table",
    svelte: "/svelte/blocks/customers-table",
  }
  for (const path of Object.values(pair))
    expect(counterpart(path)).toEqual(pair)
  const all = { react: "/blocks", vue: "/vue/blocks", svelte: "/svelte/blocks" }
  for (const path of Object.values(all)) expect(counterpart(path)).toEqual(all)
  expect(counterpart("/blocks/not-there")).toEqual({
    ...all,
    react: "/blocks/not-there",
  })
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

it("groups the Vue and Svelte pages as the React ones", () => {
  type Entry = { label: string; slug?: string; items?: Entry[] }
  /** Each page with the groups it is in, in menu order. */
  const pagesIn = (entries: Entry[], groups = ""): [string, string][] =>
    entries.flatMap(({ label, slug, items }) =>
      items ? pagesIn(items, `${groups}/${label}`) : [[groups, `/${slug}`]],
    )
  const placesOf = (pages: [string, string][]) => pages.map(([place]) => place)

  const react = pagesIn(reactSidebar).filter(
    ([group]) => group !== "/Contributing",
  )
  expect(placesOf(pagesIn(vueSidebar))).toEqual(placesOf(react))
  expect(placesOf(pagesIn(svelteSidebar))).toEqual(
    placesOf(react.filter(([, page]) => !svelteNotYet.includes(page))),
  )
})

/** React's docs pages, but for those that are for every framework. */
const reactPages = [
  ...JSON.stringify(reactSidebar).matchAll(/"slug":"([^"]+)"/g),
]
  .map(match => `/${match[1]}`)
  .filter(path => !/^\/(changelog|contributing)/.test(path))

it("has a Vue page for every React docs page", () => {
  expect(reactPages.filter(path => !vuePages[path])).toEqual([])
})

it("has a Svelte page for every React docs page, but those named", () => {
  expect(reactPages.filter(path => !sveltePages[path]).sort()).toEqual(
    [...svelteNotYet].sort(),
  )
})

/**
 * React sections whose title is not on the Vue page, with the reason: the
 * title Vue has in its place, or why there is nothing to explain.
 */
const headerHelpers = Object.fromEntries(
  [
    "actions",
    "title",
    "sort",
    "hide",
    "pin",
    "group",
    "filter",
    "filter-trigger",
    "faceted-filter",
    "date-filter-options",
    "slider-filter-options",
  ].map(name => [
    `data-table-column-${name}`,
    "a React file; one table under Column Header Internal Helpers",
  ]),
)
const reactOnly: Record<string, Record<string, string>> = {
  "/getting-started/installation": {
    "Base UI, Radix UI, React Aria and UI SDK": "Vue has one base: Reka UI",
    "React Compiler": "React only",
    "URL State Management (nuqs)": "URL State Management",
  },
  "/getting-started/manual-installation": {
    "URL State Management (nuqs)": "URL State Management",
  },
  "/getting-started/skills": {
    "Tables in artifacts": "there is no Vue skill yet",
    "What the skill teaches": "What the rules teach",
  },
  "/niko-table/introduction": {
    "Upgrading an existing install": "Vue has no older version",
    "React Query": "TanStack Query",
    SWR: "Nuxt's useFetch",
  },
  "/niko-table/overview/components": {
    DataTableFacetedFilterContent: "TableFacetedFilterContent",
    ...headerHelpers,
  },
  "/niko-table/overview/core": {
    DataTableProvider: "Your own table",
    useTableValue: "Read values that change",
  },
  "/niko-table/overview/filters": {
    TableInline: "TableInlineFilter",
    TableDraggableRow: "DataTableDraggableRow, on Components",
    TableDraggableHeader: "DataTableHeader does it",
    TableDragAlongCell: "the body does it",
  },
  "/niko-table/overview/config": {
    detectFeaturesFromChildren: "detectFeatures",
    getRegisteredComponents: "a Vue piece names its features itself",
  },
  "/data-grid/overview/core": {
    "DataGridFeaturesProvider / useDataGridFeatures":
      "provideGridFeature / features",
  },
  "/niko-table/overview/hooks": { Changelog: "changes to the React hooks" },
}

/** A page's section titles, as plain letters: `<DataGrid>` is "datagrid". */
const sections = (path: string) => {
  const file = ["", "/index"]
    .map(end => `src/content/docs${path}${end}.mdx`)
    .find(name => existsSync(name))!
  const text = readFileSync(file, "utf8").replace(
    /^\s*```[\s\S]*?^\s*```/gm,
    "",
  )
  return [...text.matchAll(/^#{2,3} (.+)$/gm)].map(([, title]) => title!)
}
const plain = (title: string) =>
  title
    .replace(/\]\([^)]*\)/g, "")
    .replace(/\bhooks?\b/gi, "composables")
    .replace(/\W/g, "")
    .toLowerCase()

// The examples are guarded by their demos: registry-vue/__tests__/parity.test.ts.
it.each(
  Object.entries(vuePages).filter(([react]) => !/\/examples/.test(react)),
)("explains every section of %s for Vue too", (react, vue) => {
  const has = new Set(sections(vue).map(plain))
  const missing = sections(react).filter(title => !has.has(plain(title)))
  expect(missing).toEqual(Object.keys(reactOnly[react] ?? {}))
})

it("keeps a reader in the docs of their framework", () => {
  expect(pageFor("vue", "/examples")).toBe("/vue/examples")
  expect(pageFor("vue", "/blocks")).toBe("/vue/blocks")
  expect(pageFor("svelte", "/blocks")).toBe("/svelte/blocks")
  expect(pageFor("vue", "/contributing")).toBe("/contributing")
  expect(pageFor("svelte", "/examples/basic-table")).toBe(
    "/svelte/examples/basic-table",
  )
  expect(pageFor("svelte", "/contributing")).toBe("/contributing")
  expect(pageFor("react", "/examples")).toBe("/examples")
})

it("knows a page's framework by its address", () => {
  expect(["/vue", "/vue/installation"].every(isVuePage)).toBe(true)
  expect(["/", "/vuex", "/examples/vue", "/svelte"].some(isVuePage)).toBe(false)
  expect(
    ["/svelte", "/svelte/getting-started/installation"].every(isSveltePage),
  ).toBe(true)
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
