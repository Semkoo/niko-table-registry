import { existsSync, readdirSync, readFileSync } from "node:fs"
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
import { componentIn } from "../../../registry-svelte/names"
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

const slugsOf = (menu: unknown) =>
  [...JSON.stringify(menu).matchAll(/"slug":"([^"]+)"/g)].map(
    ([, slug]) => `/${slug}`,
  )

it.each([
  ["Vue", vuePages, isVuePage],
  ["Svelte", sveltePages, isSveltePage],
] as const)(
  "only pairs pages that exist, with the same ones in React's menu and %s's",
  (_, pages, isIts) => {
    for (const path of Object.entries(pages).flat())
      expect(hasPage(path), path).toBe(true)
    const inReact = new Set(slugsOf(reactSidebar))
    expect(slugsOf(sidebar).filter(isIts).sort()).toEqual(
      Object.keys(pages)
        .filter(react => inReact.has(react))
        .map(react => pages[react])
        .sort(),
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

/** React's docs pages, in the menu or not, but for those for every framework. */
const reactPages = readdirSync("src/content/docs", {
  recursive: true,
  encoding: "utf8",
})
  .filter(file => file.endsWith(".mdx") && file !== "index.mdx")
  .map(file => `/${file.replace(/(\/index)?\.mdx$/, "")}`)
  .filter(
    path =>
      !/^\/(vue|svelte|changelog|contributing|privacy-policy)(\/|$)/.test(path),
  )

it("has a Vue page for every React docs page, in the menu or not", () => {
  expect(reactPages.length).toBeGreaterThan(50)
  expect(reactPages.filter(path => !vuePages[path])).toEqual([])
})

it("has a Svelte page for every React docs page, but those named", () => {
  expect(reactPages.filter(path => !sveltePages[path]).sort()).toEqual(
    [...svelteNotYet].sort(),
  )
})

it.each(["vue", "svelte"])(
  "names every %s piece on the map of components",
  name => {
    const map = readFileSync(
      `src/content/docs/${name}/niko-table/components.mdx`,
      "utf8",
    )
    const pieces = ["core", "components", "filters"].flatMap(folder =>
      readdirSync(`src/registry/${name}/niko-table/${folder}`)
        .filter(file => file.endsWith(`.${name}`))
        .map(componentIn),
    )
    expect(pieces.length).toBeGreaterThan(100)
    expect(pieces.filter(piece => !map.includes(`\`${piece}\``))).toEqual([])
  },
)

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

/**
 * Vue sections whose title is not on the Svelte page, with the reason: the
 * title Svelte has in its place, or why there is nothing to explain. Write the
 * section, or add it here.
 */
const notInSvelte: Record<string, Record<string, string>> = {
  "/getting-started/installation": {
    Nuxt: "SvelteKit",
    "Install everything (via URLs)": "every Svelte install is by URL",
  },
  "/getting-started/performance": {
    "How we measured": "Svelte has no measured numbers yet",
    "Niko Grid, from 500 to 1,000,000 rows":
      "Svelte has no measured numbers yet",
    "Niko Table, from 500 to 1,000,000 rows":
      "Svelte has no measured numbers yet",
  },
  "/niko-table/introduction": {
    "Nuxt's useFetch": "SvelteKit's load",
  },
  "/niko-table/overview/config": {
    detectFeatures: "no such function: each piece turns its feature on",
    registerComponentFeatures: "no such hook: useTableFeature does it",
  },
}

/** React's sections on an example page that have another title in Svelte. */
const renamedInSvelte: Record<string, Record<string, string>> = {
  "/examples/advanced-nuqs-table": { useQueryStates: "useUrlTableState" },
  "/examples/server-side-table": {
    "Fetching with TanStack Query": "Fetching with useLatest",
  },
  "/examples/cell-types-grid": {
    "Validity via `resolve`": "Validity via `resolveCell`",
  },
  "/examples/infinite-scroll-virtualized-table": {
    "`<DataTableVirtualizedBody />` with `onNearEnd` + `<DataTableVirtualizedLoadingMore />`":
      "`<DataTableVirtualizedBody />` with `onNearEnd` + `<DataTableLoadingMore />`",
    "How `DataTableVirtualizedLoadingMore` works with the virtualizer":
      "How `DataTableLoadingMore` works with the virtualizer",
    "Pattern: wiring TanStack Query's `useInfiniteQuery`":
      "Pattern: wiring TanStack Query's `createInfiniteQuery`",
  },
  "/examples/virtualization-table": {
    DataTableVirtualizedHeader: "DataTableHeader",
    DataTableVirtualizedEmptyBody: "DataTableEmptyBody",
    DataTableVirtualizedSkeleton: "DataTableSkeleton",
    DataTableVirtualizedLoading: "DataTableLoading",
  },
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
    .replace(/\b(hooks?|composables)\b/gi, "hooks")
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

const isExample = ([react]: [string, string]) => react.startsWith("/examples/")

it.each(Object.entries(sveltePages).filter(page => !isExample(page)))(
  "explains every Vue section of %s for Svelte too",
  (react, svelte) => {
    const has = new Set(sections(svelte).map(plain))
    const missing = sections(vuePages[react]!).filter(
      title => !has.has(plain(title)),
    )
    expect(missing).toEqual(Object.keys(notInSvelte[react] ?? {}))
  },
)

it.each(Object.entries(sveltePages).filter(isExample))(
  "has every section of %s on Svelte's page, in the same order",
  (react, svelte) => {
    const renamed = renamedInSvelte[react] ?? {}
    const wanted = sections(react).map(title => plain(renamed[title] ?? title))
    const found = sections(svelte).map(plain)
    expect(found.filter(title => wanted.includes(title))).toEqual(wanted)
  },
)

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
