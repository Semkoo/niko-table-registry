import { readdirSync, readFileSync } from "node:fs"
import { posix, resolve } from "node:path"
import { describe, expect, it } from "vitest"
import { buildItems } from "../../scripts/build-svelte-registry.mjs"

const root = resolve(import.meta.dirname, "../..")
const tree = resolve(root, "src/registry/svelte/niko-table")
const blocksTree = resolve(root, "src/registry/svelte/blocks")
const items = buildItems()
const files = items.flatMap(item => item.files)
const byName = new Map(items.map(item => [item.name, item]))
const { dependencies, devDependencies } = JSON.parse(
  readFileSync(resolve(root, "package.json"), "utf8"),
)
const versions: Record<string, string> = { ...devDependencies, ...dependencies }
const LIVE = "https://niko-table.com/r-svelte/"

describe("the r-svelte registry", () => {
  it("ships every file of the trees, once, from the components folder", () => {
    const filesIn = (dir: string, folder: string) =>
      readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter(entry => entry.isFile())
        .map(
          entry =>
            folder + resolve(entry.parentPath, entry.name).slice(dir.length),
        )
    expect(files.map(file => file.target).sort()).toEqual(
      [
        ...filesIn(tree, "niko-table"),
        ...filesIn(blocksTree, "").map(file => file.slice(1)),
      ].sort(),
    )
  })

  it("puts a block in a folder of its name, with React's colours", () => {
    const react: { name: string; cssVars?: object }[] = JSON.parse(
      readFileSync(resolve(root, "registry.json"), "utf8"),
    ).items
    const blocks = items.filter(
      item => item.files.length && !item.files[0]!.target.startsWith("niko-"),
    )
    expect(blocks.map(({ name }) => name)).toContain("customers-table")
    for (const block of blocks) {
      for (const { target } of block.files)
        expect(target.startsWith(`${block.name}/`), target).toBe(true)
      const twin = react.find(({ name }) => name === block.name)
      expect(block.cssVars, block.name).toEqual(twin?.cssVars)
    }
  })

  it("leaves the app's own aliases to the CLI", () => {
    for (const { target, content } of files)
      expect(content, target).not.toMatch(/"(#lib|\$lib|@)\/(components|utils)/)
    const root = files.find(({ target }) => /data-table-root/.test(target))!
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
        for (const [, from] of content.matchAll(
          / from "((?:\.|\$COMPONENTS\$\/)[^"]+)"/g,
        )) {
          const path = from!.startsWith(".")
            ? posix.join(posix.dirname(target), from!)
            : from!.slice("$COMPONENTS$/".length)
          const ships = owner.get(path) ?? owner.get(path.replace(/js$/, "ts"))
          expect(installed.has(ships!), `${target}: ${from}`).toBe(true)
        }
      }
    }
  })

  it("says the type of every button", () => {
    for (const { target, content } of files)
      for (const [tag] of content.matchAll(/<[Bb]utton\s(?:=>|[^>])*>/g))
        // With an `href` it is a link.
        expect(tag, target).toMatch(/\s(type="|href=)/)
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
      `@tanstack/svelte-table@${versions["@tanstack/svelte-table"]}`,
      "esm-env",
    ])
    expect(JSON.stringify(items)).not.toMatch(
      /from \\"(react|vue|@tanstack\/(react|vue)-table|lucide-react|@lucide\/vue)\\"/,
    )
  })

  it("asks for the versions tested here, and so does the page to copy by hand", () => {
    const page = readFileSync(
      resolve(
        root,
        "src/content/docs/svelte/getting-started/manual-installation.mdx",
      ),
      "utf8",
    )
    const [all = [], ...later] = [
      ...page.matchAll(/action="install" command="([^"]+)"/g),
    ].map(match => match[1]!.split(" ").sort())
    const wanted = [...new Set(items.flatMap(item => item.dependencies))].sort()
    // The model that runs in the browser is its own step.
    expect(all).toEqual(wanted.filter(name => name !== "@mlc-ai/web-llm"))
    expect(wanted).toEqual(expect.arrayContaining(later.flat()))
    const withVersion = wanted.filter(name => name.lastIndexOf("@") > 0)
    expect(withVersion).toHaveLength(5)
    for (const name of withVersion) {
      const at = name.lastIndexOf("@")
      expect(name.slice(at + 1)).toBe(versions[name.slice(0, at)])
    }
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
