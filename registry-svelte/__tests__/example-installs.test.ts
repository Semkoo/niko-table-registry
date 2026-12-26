/** The install lines of an example's page bring every file its demos import. */
import { readFileSync, readdirSync } from "node:fs"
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
      found.add(path.slice(16).replace(/\/index\.js$|\.js$/, ""))
    if (path.startsWith("."))
      importsOf(
        posix.join(posix.dirname(file), path.replace(/\.js$/, ".ts")),
        found,
        seen,
      )
  }
  return found
}

/** What an install brings, also through what it depends on. */
function installed(name: string, found = new Set<string>()) {
  if (!name.startsWith("https://")) return found.add(`ui/${name}`)
  const item = name.split("/").at(-1)!
  if (found.has(item)) return found
  found.add(item)
  const { files, registryDependencies = [] } = JSON.parse(
    read(`public/r-svelte/${item}`),
  ) as Item
  for (const { target } of files) found.add(target.replace(/\.ts$/, ""))
  for (const dependency of registryDependencies) installed(dependency, found)
  return found
}

// Not the gallery, which has no example of its own.
const examplePages = readdirSync(resolve(root, pages)).filter(
  page => page !== "index.mdx",
)

it.each(examplePages)("%s", page => {
  const text = read(`${pages}/${page}`)
  const found = new Set<string>()
  for (const [, names] of text.matchAll(/shadcn-svelte@latest add ([^"]+)"/g))
    for (const name of names!.split(" ")) installed(name, found)
  const needed = [...text.matchAll(/<SveltePreview demo="([^"]+)"/g)].flatMap(
    ([, demo]) => [...importsOf(`${demos}/${demo}.svelte`)],
  )
  expect(needed).not.toEqual([])
  expect(needed.filter(path => !found.has(path))).toEqual([])
})
