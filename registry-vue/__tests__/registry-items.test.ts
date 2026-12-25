import { readdirSync, readFileSync } from "node:fs"
import { dirname, posix, resolve } from "node:path"
import { describe, expect, it } from "vitest"
import { buildItems } from "../../scripts/build-vue-registry.mjs"

const root = resolve(import.meta.dirname, "../..")
const tree = resolve(root, "src/registry/vue/niko-table")
const blocksTree = resolve(root, "src/registry/vue/blocks")
const items = buildItems()
const byName = new Map(items.map(item => [item.name, item]))
const LIVE = "https://niko-table.com/r-vue/"

describe("the r-vue registry", () => {
  it("ships every file of the trees, once, in components/", () => {
    const filesIn = (dir: string, folder: string) =>
      readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter(entry => entry.isFile())
        .map(
          entry =>
            folder + resolve(entry.parentPath, entry.name).slice(dir.length),
        )
    const shipped = items.flatMap(item => item.files.map(file => file.path))
    expect(shipped.sort()).toEqual(
      [
        ...filesIn(tree, "components/niko-table"),
        ...filesIn(blocksTree, "components"),
      ].sort(),
    )
  })

  it("puts a block where React puts it, with the same colours", () => {
    const react = JSON.parse(
      readFileSync(resolve(root, "registry.json"), "utf8"),
    ).items as {
      name: string
      cssVars?: object
      files: { path: string; target: string }[]
    }[]
    const blocks = items.filter(item =>
      item.files.some(({ path }) => !path.includes("/niko-table/")),
    )
    expect(blocks.map(({ name }) => name)).toContain("customers-table")
    for (const block of blocks) {
      const twin = react.find(({ name }) => name === block.name)!
      const folder = `${dirname(twin.files[0]!.target)}/`
      for (const { path } of block.files)
        expect(path.startsWith(folder), path).toBe(true)
      expect(block.cssVars).toEqual(twin.cssVars)
    }
  })

  it("imports only what an install has, by a path the CLI leaves alone", () => {
    const owner = new Map(
      items.flatMap(item => item.files.map(({ path }) => [path, item.name])),
    )
    const needs = (name: string): string[] => [
      name,
      ...byName
        .get(name)!
        .registryDependencies.filter(dep => dep.startsWith(LIVE))
        .flatMap(dep => needs(dep.slice(LIVE.length, -".json".length))),
    ]
    for (const item of items) {
      const installed = new Set(needs(item.name))
      for (const { path, content } of item.files) {
        expect(content, path).not.toContain('"@/components/niko-table/')
        for (const [, from] of content.matchAll(/ from "(\.[^"]+)"/g)) {
          const target = posix.join(posix.dirname(path), from!)
          const ships = owner.get(target) ?? owner.get(`${target}.ts`)
          expect(installed.has(ships!), `${path}: ${from}`).toBe(true)
        }
      }
    }
  })

  it("says the type of every button: one without submits the form around it", () => {
    for (const { path, content } of items.flatMap(item => item.files))
      for (const [tag] of content.matchAll(/<Button\s(?:"[^"]*"|[^">])*>/g))
        expect(tag, path).toMatch(/\s:?type="|\sas="a"/)
  })

  it("has no folder the CLI would take for one of the app's own", () => {
    const files = items.flatMap(item => item.files.map(file => file.path))
    expect(files.filter(path => path.includes("/composables/"))).toEqual([])
    expect(items.flatMap(item => item.files)[0]).not.toHaveProperty("target")
  })

  it("lists what the files import, and nothing from React", () => {
    const pagination = byName.get("data-table-pagination")!
    expect(pagination.registryDependencies.sort()).toEqual([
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
