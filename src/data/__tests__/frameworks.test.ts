import { existsSync, readdirSync, readFileSync } from "node:fs"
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

const slugsOf = (menu: unknown) =>
  [...JSON.stringify(menu).matchAll(/"slug":"([^"]+)"/g)].map(
    ([, slug]) => `/${slug}`,
  )

it("only pairs pages that exist, with the same ones in both menus", () => {
  for (const path of Object.entries(vuePages).flat())
    expect(hasPage(path), path).toBe(true)
  const inReact = new Set(slugsOf(reactSidebar))
  expect(slugsOf(sidebar).filter(isVuePage).sort()).toEqual(
    Object.keys(vuePages)
      .filter(react => inReact.has(react))
      .map(react => vuePages[react])
      .sort(),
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

it("has a Vue page for every React docs page, in the menu or not", () => {
  // One page for both frameworks.
  const shared = /^\/(vue|changelog|contributing|privacy-policy)(\/|$)/
  const paths = readdirSync("src/content/docs", {
    recursive: true,
    encoding: "utf8",
  })
    .filter(file => file.endsWith(".mdx") && file !== "index.mdx")
    .map(file => `/${file.replace(/(\/index)?\.mdx$/, "")}`)
    .filter(path => !shared.test(path))
  expect(paths.length).toBeGreaterThan(50)
  expect(paths.filter(path => !vuePages[path])).toEqual([])
})

it("names every Vue piece on the map of components", () => {
  const map = readFileSync(
    "src/content/docs/vue/niko-table/components.mdx",
    "utf8",
  )
  const pieces = ["core", "components", "filters"].flatMap(folder =>
    readdirSync(`src/registry/vue/niko-table/${folder}`)
      .filter(file => file.endsWith(".vue"))
      .map(file => file.replace(".vue", "")),
  )
  expect(pieces.length).toBeGreaterThan(100)
  expect(pieces.filter(name => !map.includes(`\`${name}\``))).toEqual([])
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
