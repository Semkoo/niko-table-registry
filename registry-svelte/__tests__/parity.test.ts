/**
 * Svelte has the install items, files and docs pages that Vue has, but for the
 * files listed here and the pages in `svelteNotYet`. One that is in both by now
 * fails, so the lists only hold what differs.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs"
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
        .replace("composables", "hooks")
      return !["", "/index"].some(end =>
        existsSync(resolve(root, `src/content/docs${twin}${end}.mdx`)),
      )
    })
    .map(([react]) => react)
  expect(missing.sort()).toEqual([...svelteNotYet].sort())
})

/** Vue's own helpers, and where Svelte has the same. */
const ONLY_VUE = {
  "niko-table/core/data-table-cell": "Svelte's is DataTableCellContent",
  "niko-table/lib/body-cell": "Svelte's <td> is in DataTableBodyRow only",
  "niko-table/lib/column-slots": "Svelte's is column-snippets",
  "niko-table/lib/stable-list":
    "only Reka UI starts a list over for a new array",
  "niko-table/lib/use-body-rows": "Svelte's bodies read the rows themselves",
}
/** Svelte's own helpers, and why Vue does without. */
const ONLY_SVELTE = {
  "niko-table/core/DataTableCellContent": "Vue's is data-table-cell",
  "niko-table/core/DataTableReady": "tells the root that every piece is there",
  "niko-table/grid/cells/GridEditorTrigger":
    "Vue's editors each have their own",
  "niko-table/lib/column-snippets": "Vue's is column-slots",
  "niko-table/lib/drag-sensors": "Vue's tables keep dnd-kit's own settings",
  "niko-table/lib/focus-trigger":
    "for Safari with Bits UI, which does not focus it",
  "niko-table/lib/keep-raised": "a dragged item that Svelte moves would close",
  "niko-table/lib/matches-search": "Reka UI's lists search without accents",
  "niko-table/lib/unique": "Svelte stops at two equal keys in an {#each}",
  "examples/niko-table/column-pinning/ResetPinning":
    "Vue's example has no reset button",
}

/** Every file, without what comes after its name. */
const filesOf = (tree: string) =>
  ["niko-table", "blocks", "examples"].flatMap(folder =>
    readdirSync(resolve(root, `src/registry/${tree}/${folder}`), {
      recursive: true,
      withFileTypes: true,
    })
      .filter(entry => entry.isFile())
      .map(({ parentPath, name }) =>
        `${parentPath}/${name}`
          .slice(resolve(root, `src/registry/${tree}`).length + 1)
          .replace(/(\.svelte)?\.(vue|svelte|ts)$/, "")
          // Svelte's hooks have a folder of their own, as React's do.
          .replace("/hooks/", "/lib/"),
      ),
  )

it("has its hooks in hooks/, and its plain helpers in lib/", () => {
  for (const [folder, areHooks] of [
    ["hooks", true],
    ["grid/hooks", true],
    ["lib", false],
    ["grid/lib", false],
  ] as const) {
    const path = resolve(root, "src/registry/svelte/niko-table", folder)
    const wrong = readdirSync(path).filter(
      file =>
        /^export (function|const) use[A-Z]/m.test(
          readFileSync(resolve(path, file), "utf8"),
        ) !== areHooks,
    )
    expect(wrong, folder).toEqual([])
  }
})

it("has a file for each of Vue's, and no other", () => {
  const vue = filesOf("vue")
  const svelte = filesOf("svelte")
  expect(vue.length).toBeGreaterThan(300)
  const without = (all: string[], others: string[]) =>
    all.filter(name => !others.includes(name)).sort()
  expect(without(vue, svelte)).toEqual(Object.keys(ONLY_VUE).sort())
  expect(without(svelte, vue)).toEqual(Object.keys(ONLY_SVELTE).sort())
})
