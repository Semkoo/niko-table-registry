/** What the `niko-table-vue` skill names has to exist, or an assistant writes code that does not run. */
import { existsSync, globSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import { expect, it } from "vitest"

const root = resolve(import.meta.dirname, "../..")
const read = (path: string) => readFileSync(resolve(root, path), "utf8")
const skill = read(".agents/skills/niko-table-vue/SKILL.md")
const tree = resolve(root, "src/registry/vue/niko-table")
const all = (pattern: RegExp) => [
  ...new Set([...skill.matchAll(pattern)].map(match => match[1]!)),
]

it("names only components and files that exist", () => {
  const files = globSync("**/*.vue", { cwd: tree }).map(file =>
    file.split("/").at(-1)!.replace(".vue", ""),
  )
  const components = all(
    /(?<!\w)<((?:Data(?:Table|Grid)|RowMenu|Grid)\w+)/g,
  ).concat(all(/`(Data(?:Table|Grid)\w*|Grid\w+Cell)`/g))
  expect(components.length).toBeGreaterThan(40)
  expect(components.filter(name => !files.includes(name))).toEqual([])

  const imports = all(/"@\/components\/niko-table\/([^"]+)"/g).concat(
    all(/`((?:lib|grid\/lib)\/[\w-]+)(?:\.ts)?`/g),
  )
  expect(
    imports.filter(
      path =>
        !existsSync(resolve(tree, path)) &&
        !existsSync(resolve(tree, `${path}.ts`)),
    ),
  ).toEqual([])
})

it("installs only items of the Vue registry", () => {
  const items = JSON.parse(read("registry.vue.json")).items as {
    name: string
  }[]
  const names = all(/@niko-table\/([\w-]+)/g)
  expect(names.length).toBeGreaterThan(5)
  expect(names.filter(name => !items.some(item => item.name === name))).toEqual(
    [],
  )
  expect(skill).not.toMatch(/npx shadcn@/)
})

it("links only to Vue pages and sections that exist", () => {
  const links = all(/https:\/\/niko-table\.com\/([^\s)`,"]*[\w-])/g).filter(
    path => !path.startsWith("r-vue/"),
  )
  expect(links.length).toBeGreaterThan(15)
  for (const link of links) {
    expect(link).toMatch(/^vue(\/|$)/)
    const [path, hash] = link.split("#")
    const file = [`${path}.mdx`, `${path}/index.mdx`]
      .map(name => resolve(root, "src/content/docs", name))
      .find(existsSync)
    expect(file, link).toBeDefined()
    if (!hash) continue
    const sections = [
      ...readFileSync(file!, "utf8").matchAll(/^#+ (.+)$/gm),
    ].map(match => match[1]!.toLowerCase().replace(/ /g, "-"))
    expect(sections, link).toContain(hash)
  }
})
