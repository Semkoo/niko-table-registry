/** The install lines of an example's page bring every file its demos import. */
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { posix, resolve } from "node:path"
import { expect, it } from "vitest"

const root = resolve(import.meta.dirname, "../..")
const read = (path: string) => readFileSync(resolve(root, path), "utf8")
const demos = "src/registry/svelte/examples/niko-table"
const pages = "src/content/docs/svelte/examples"

type Item = {
  files: { target: string }[]
  registryDependencies?: string[]
}

/** What an example imports, also through its own files. */
function importsOf(
  file: string,
  found = new Set<string>(),
  seen = new Set<string>(),
) {
  if (seen.has(file)) return found
  seen.add(file)
  for (const [path] of read(file).matchAll(/(?<= from ")[^"]+/g)) {
    if (path.startsWith("#lib/components/"))
      found.add(
        path
          .slice(16)
          .replace(/^(ui\/[^/]+)\/.*/, "$1")
          .replace(/\.js$/, ".ts"),
      )
    if (path.startsWith("."))
      importsOf(posix.join(posix.dirname(file), path), found, seen)
  }
  return found
}

/** What an install brings, also through what it depends on. */
function installed(name: string, found = new Set<string>()) {
  if (!name.includes("niko-table")) return found.add(`ui/${name}`)
  const item = name.split("/").at(-1)!.replace(".json", "")
  if (found.has(item)) return found
  found.add(item)
  const { files, registryDependencies = [] } = JSON.parse(
    read(`public/r-svelte/${item}.json`),
  ) as Item
  for (const { target } of files) found.add(target)
  for (const dependency of registryDependencies) installed(dependency, found)
  return found
}

/** The example items each demo needs, until its page can say so itself. */
const NEEDS: Record<string, string> = {
  simple: "data-table",
  basic:
    "data-table data-table-pagination data-table-column-sort data-table-view-menu",
  search:
    "data-table data-table-pagination data-table-column-sort data-table-view-menu data-table-search-filter",
  "row-selection":
    "data-table data-table-pagination data-table-column-sort data-table-view-menu data-table-search-filter data-table-selection-bar data-table-export-button",
  faceted:
    "data-table data-table-pagination data-table-column-sort data-table-view-menu data-table-search-filter data-table-clear-filter data-table-faceted-filter data-table-column-faceted-filter",
  aside:
    "data-table data-table-pagination data-table-column-sort data-table-view-menu data-table-search-filter data-table-aside",
}
// Every `ui/` piece an example uses itself is on its page's install line too.
const missing = (demo: string, found: Set<string>) =>
  [...importsOf(`${demos}/${demo}.svelte`)].filter(path => !found.has(path))

it.each(Object.entries(NEEDS))(
  "the items of %s bring it all",
  (demo, names) => {
    const found = new Set<string>()
    for (const name of names.split(" ")) installed(`@niko-table/${name}`, found)
    expect(
      missing(demo, found).filter(path => !path.startsWith("ui/")),
    ).toEqual([])
  },
)

if (existsSync(resolve(root, pages)))
  it.each(readdirSync(resolve(root, pages)))("%s", page => {
    const text = read(`${pages}/${page}`)
    const found = new Set<string>()
    for (const [, names] of text.matchAll(/shadcn-svelte@latest add ([^"]+)"/g))
      for (const name of names!.split(" ")) installed(name, found)
    const demosOf = [...text.matchAll(/<SveltePreview demo="([^"]+)"/g)]
    expect(demosOf.flatMap(([, demo]) => missing(demo!, found))).toEqual([])
  })
