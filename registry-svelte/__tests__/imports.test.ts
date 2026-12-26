/** What the core loads, and how the tree is written. */
import { existsSync, globSync, readFileSync } from "node:fs"
import { posix, resolve } from "node:path"
import { expect, it } from "vitest"
import { fileOf } from "../names"

const tree = resolve(
  import.meta.dirname,
  "../../src/registry/svelte/niko-table",
)
const read = (file: string) => readFileSync(resolve(tree, file), "utf8")

/** Every file and shadcn-svelte component a file loads, through others too. */
function reachable(entry: string) {
  const seen = new Set([entry])
  for (const file of seen) {
    if (file.startsWith("#")) continue
    for (const [statement, path] of read(file).matchAll(
      /^\s*(?:import |(?:import|export|\})[^"\n]*? from )"([^"]+)"/gm,
    )) {
      if (statement.trim().startsWith("import type")) continue
      if (path!.startsWith("#lib/components/ui/")) seen.add(path!)
      if (!path!.startsWith(".")) continue
      const target = posix.join(posix.dirname(file), path!)
      seen.add(target.replace(/\.js$/, ".ts"))
    }
  }
  return [...seen]
}
const menus = (entry: string) =>
  reachable(entry).filter(path => /menu/i.test(path))

it.each(["DataTableRoot", "DataTable", "DataTableHeader", "DataTableBody"])(
  "%s loads no menu",
  name => expect(menus(`core/${fileOf(name)}.svelte`)).toEqual([]),
)

it.each([
  ["DataTableColumnActions", "dropdown-menu"],
  ["DataTableRowContextMenuSlot", "context-menu"],
])("finds the menu from %s", (name, menu) => {
  expect(menus(`components/${fileOf(name)}.svelte`)).toContain(
    `#lib/components/ui/${menu}/index.js`,
  )
})

it("imports files that are there, the way a new app writes them", () => {
  const files = globSync("**/*.{ts,svelte}", { cwd: tree })
  expect(files.length).toBeGreaterThan(40)
  for (const file of files) {
    for (const [, path] of read(file).matchAll(/ from "([.#][^"]+)"/g)) {
      expect(path, file).toMatch(
        /^(#lib\/components\/ui\/[a-z-]+\/index\.js|#lib\/utils\.js|\..+\.(js|svelte))$/,
      )
      if (!path!.startsWith(".")) continue
      const target = resolve(tree, posix.dirname(file), path!)
      expect(existsSync(target.replace(/\.js$/, ".ts")), target).toBe(true)
    }
  }
})
