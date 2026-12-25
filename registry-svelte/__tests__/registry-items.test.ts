import { readdirSync } from "node:fs"
import { posix, resolve } from "node:path"
import { describe, expect, it } from "vitest"
import { buildItems } from "../../scripts/build-svelte-registry.mjs"

const tree = resolve(
  import.meta.dirname,
  "../../src/registry/svelte/niko-table",
)
const items = buildItems()
const files = items.flatMap(item => item.files)
const byName = new Map(items.map(item => [item.name, item]))
const LIVE = "https://niko-table.com/r-svelte/"

describe("the r-svelte registry", () => {
  it("ships every file of the tree, once, in niko-table/", () => {
    const expected = readdirSync(tree, { recursive: true, withFileTypes: true })
      .filter(entry => entry.isFile())
      .map(
        entry =>
          "niko-table" +
          resolve(entry.parentPath, entry.name).slice(tree.length),
      )
    expect(files.map(file => file.target).sort()).toEqual(expected.sort())
  })

  it("leaves the app's own aliases to the CLI", () => {
    for (const { target, content } of files)
      expect(content, target).not.toMatch(/"(#lib|\$lib|@)\/(components|utils)/)
    const root = files.find(({ target }) => /DataTableRoot/.test(target))!
    expect(root.content).toContain('from "$UI$/tooltip/index.js"')
    expect(root.content).toContain('from "$UTILS$.js"')
  })

  it("imports only what an install has", () => {
    const owner = new Map(
      items.flatMap(item => item.files.map(file => [file.target, item.name])),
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
      for (const { target, content } of item.files) {
        for (const [, from] of content.matchAll(/ from "(\.[^"]+)"/g)) {
          const path = posix.join(posix.dirname(target), from!)
          const ships = owner.get(path) ?? owner.get(path.replace(/js$/, "ts"))
          expect(installed.has(ships!), `${target}: ${from}`).toBe(true)
        }
      }
    }
  })

  it("says the type of every button", () => {
    for (const { target, content } of files)
      for (const [tag] of content.matchAll(/<[Bb]utton\s(?:=>|[^>])*>/g))
        expect(tag, target).toMatch(/\stype="/)
  })

  it("lists what the files import, and nothing from React or Vue", () => {
    const pagination = byName.get("data-table-pagination")!
    expect(pagination.registryDependencies).toEqual([
      `${LIVE}data-table-core.json`,
      "button",
      "input",
      "select",
      "skeleton",
    ])
    expect(pagination.dependencies).toContain("@lucide/svelte")
    expect(byName.get("data-table")!.dependencies).toEqual([
      "@lucide/svelte",
      "@tanstack/svelte-table@^9",
      "esm-env",
    ])
    expect(JSON.stringify(items)).not.toMatch(
      /from \\"(react|vue|@tanstack\/(react|vue)-table|lucide-react|@lucide\/vue)\\"/,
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
