/** A table without a row menu must not load the menu code. */
import { globSync, readFileSync } from "node:fs"
import { posix, resolve } from "node:path"
import { expect, it } from "vitest"

const tree = resolve(import.meta.dirname, "../../src/registry/vue/niko-table")

/** Every file and shadcn-vue component a file loads, through others too. */
function reachable(entry: string) {
  const seen = new Set([entry])
  for (const file of seen) {
    if (file.startsWith("@")) continue
    const source = readFileSync(resolve(tree, file), "utf8")
    for (const [statement, path] of source.matchAll(
      /^(?:import |(?:import|export|\})[^"\n]*? from )"([^"]+)"/gm,
    )) {
      if (statement.startsWith("import type")) continue
      if (path!.startsWith("@/components/ui/")) seen.add(path!)
      if (!path!.startsWith(".")) continue
      const target = posix.join(posix.dirname(file), path!)
      seen.add(target.endsWith(".vue") ? target : `${target}.ts`)
    }
  }
  return [...seen]
}
const menus = (entry: string) =>
  reachable(entry).filter(path => /menu/i.test(path))

it.each(["DataTableRoot", "DataTable", "DataTableHeader", "DataTableBody"])(
  "%s loads no menu",
  name => expect(menus(`core/${name}.vue`)).toEqual([]),
)

it("finds the menu from the slot", () => {
  expect(menus("components/DataTableRowContextMenuSlot.vue")).toContain(
    "@/components/ui/context-menu",
  )
})

it("every button says whether it submits a form around the table", () => {
  const files = globSync(`${tree}/**/*.vue`)
  expect(files.length).toBeGreaterThan(50)
  const untyped = files.filter(file =>
    [
      ...readFileSync(file, "utf8").matchAll(
        /<(?:Button|button)\b(?:"[^"]*"|[^>"])*>/g,
      ),
    ].some(([tag]) => !/\btype="/.test(tag)),
  )
  expect(untyped).toEqual([])
})
