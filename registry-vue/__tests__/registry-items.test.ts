import { readdirSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"
import { buildItems } from "../../scripts/build-vue-registry.mjs"

const tree = resolve(import.meta.dirname, "../../src/registry/vue/niko-table")
const items = buildItems()
const byName = new Map(items.map(item => [item.name, item]))
const LIVE = "https://niko-table.com/r-vue/"

describe("the r-vue registry", () => {
  it("ships every file of the tree, once", () => {
    const files = readdirSync(tree, { recursive: true, withFileTypes: true })
      .filter(entry => entry.isFile())
      .map(entry =>
        resolve(entry.parentPath, entry.name).slice(tree.length + 1),
      )
    const shipped = items.flatMap(item =>
      item.files.map(file => file.path.replace("components/niko-table/", "")),
    )
    expect(shipped.toSorted()).toEqual(files.toSorted())
  })

  it("has no folder the CLI would take for one of the app's own", () => {
    const files = items.flatMap(item => item.files.map(file => file.path))
    expect(files.filter(path => path.includes("/composables/"))).toEqual([])
    expect(items.flatMap(item => item.files)[0]).not.toHaveProperty("target")
  })

  it("lists what the files import, and nothing from React", () => {
    const pagination = byName.get("data-table-pagination")!
    expect(pagination.registryDependencies.toSorted()).toEqual([
      "button",
      `${LIVE}data-table-core.json`,
      "input",
      "select",
      "skeleton",
    ])
    expect(pagination.dependencies).toContain("@lucide/vue")
    expect(byName.get("data-table-core")!.dependencies).toContain(
      "@tanstack/vue-table@^9",
    )
    expect(JSON.stringify(items)).not.toMatch(
      /from \\"(react|@tanstack\/react-table|lucide-react)\\"/,
    )
  })

  it("has no item that depends on itself, through others or not", () => {
    const visit = (name: string, trail: string[]) => {
      expect(trail).not.toContain(name)
      for (const dep of byName.get(name)!.registryDependencies) {
        if (dep.startsWith(LIVE))
          visit(dep.slice(LIVE.length, -".json".length), [...trail, name])
      }
    }
    for (const { name } of items) visit(name, [])
  })
})
