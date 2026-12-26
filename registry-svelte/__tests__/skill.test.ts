/** What the `niko-table-svelte` skill names has to exist, or an assistant writes code that does not run. */
import { existsSync, globSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import { compile, compileModule } from "svelte/compiler"
import ts from "typescript"
import { expect, it } from "vitest"
import { componentIn } from "../names"

const root = resolve(import.meta.dirname, "../..")
const read = (path: string) => readFileSync(resolve(root, path), "utf8")
const skill = read(".agents/skills/niko-table-svelte/SKILL.md")
const registry = resolve(root, "src/registry/svelte")
const tree = resolve(registry, "niko-table")
const all = (pattern: RegExp) => [
  ...new Set([...skill.matchAll(pattern)].map(match => match[1]!)),
]

it("names only components, files and hooks that exist", () => {
  const files = globSync("**/*.svelte", { cwd: tree }).map(componentIn)
  const components = all(
    /(?<!\w)<((?:Data(?:Table|Grid)|RowMenu|Grid)\w+)/g,
  ).concat(all(/`(Data(?:Table|Grid)\w*|Grid\w+Cell)`/g))
  expect(components.length).toBeGreaterThan(40)
  expect(components.filter(name => !files.includes(name))).toEqual([])

  // An import is written with `.js`, also for a `.ts` file.
  const paths = all(/"#lib\/components\/niko-table\/([^"]+)"/g).concat(
    all(/`((?:core|lib|hooks|grid\/\w+)\/[\w.-]+)`/g),
  )
  expect(paths.length).toBeGreaterThan(30)
  expect(
    paths.filter(
      path => !existsSync(resolve(tree, path.replace(/\.js$/, ".ts"))),
    ),
  ).toEqual([])

  const code = globSync("**/*.ts", { cwd: registry })
    .map(file => readFileSync(resolve(registry, file), "utf8"))
    .join("\n")
  const hooks = all(/(?<![\w-])(use[A-Z]\w+)/g).filter(
    name => name !== "useState",
  )
  expect(hooks.length).toBeGreaterThan(5)
  expect(
    hooks.filter(name => !code.includes(`export function ${name}`)),
  ).toEqual([])
})

it("installs only items of the Svelte registry", () => {
  const items = (
    JSON.parse(read("registry.svelte.json")).items as { name: string }[]
  ).map(({ name }) => name)
  const names = all(/r-svelte\/([\w-]+)\.json/g).concat(
    all(/`(data-table[\w-]*)`/g),
  )
  expect(names.length).toBeGreaterThan(5)
  expect(names.filter(name => !items.includes(name))).toEqual([])
  expect(skill).not.toMatch(/npx shadcn(-vue)?@/)
})

it("links only to Svelte pages and sections that exist", () => {
  const links = all(/https:\/\/niko-table\.com\/([^\s)`,"]*[\w-])/g).filter(
    path => !path.startsWith("r-svelte/"),
  )
  expect(links.length).toBeGreaterThan(15)
  for (const link of links) {
    expect(link).toMatch(/^svelte(\/|$)/)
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

it("shows code that Svelte compiles without a warning", () => {
  const samples = [...skill.matchAll(/^ *```(svelte|ts)\n([\s\S]*?)^ *```/gm)]
  expect(samples.length).toBeGreaterThan(5)
  for (const [, language, code] of samples) {
    const { warnings } =
      language === "svelte"
        ? compile(code!, { runes: true })
        : compileModule(ts.transpile(code!, { target: 99 }), {})
    expect(
      warnings.map(({ code }) => code),
      code,
    ).toEqual([])
  }
})
