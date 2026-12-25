/** The install lines of an example's page bring every file its demos import. */
import { readFileSync, readdirSync } from "node:fs"
import { posix, resolve } from "node:path"
import { expect, it } from "vitest"

const root = resolve(import.meta.dirname, "../..")
const read = (path: string) => readFileSync(resolve(root, path), "utf8")
const demos = "src/registry/vue/examples/niko-table"
const pages = "src/content/docs/vue/examples"

type Item = {
  files: { path: string; target?: string }[]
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
    if (path.startsWith("@/components/")) found.add(path.slice(13))
    if (!path.startsWith(".")) continue
    const target = posix.join(posix.dirname(file), path)
    importsOf(target.endsWith(".vue") ? target : `${target}.ts`, found, seen)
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
    read(`public/r-vue/${item}.json`),
  ) as Item
  for (const { path } of files)
    found.add(path.slice(path.indexOf("niko-table/")).replace(/\.ts$/, ""))
  for (const dependency of registryDependencies) installed(dependency, found)
  return found
}

it.each(readdirSync(resolve(root, pages)))("%s", page => {
  const text = read(`${pages}/${page}`)
  const found = new Set<string>()
  for (const [, names] of text.matchAll(/shadcn-vue@latest add ([^"]+)"/g))
    for (const name of names!.split(" ")) installed(name, found)
  const needed = [...text.matchAll(/<VuePreview demo="([^"]+)"/g)].flatMap(
    ([, demo]) => [...importsOf(`${demos}/${demo}.vue`)],
  )
  expect([...new Set(needed)].filter(path => !found.has(path))).toEqual([])
})

it("shows the Drizzle code that the demo runs", () => {
  const code = read(`${demos}/shared/drizzle/build-where.ts`).trim()
  const inDocs = code
    .replace("  type AnyPgColumn,\n", "")
    .replace(
      '} from "./mock-drizzle"',
      '} from "drizzle-orm"\nimport type { AnyPgColumn } from "drizzle-orm/pg-core"',
    )
  expect(read(`${pages}/drizzle-orm.mdx`)).toContain(inDocs)
})
