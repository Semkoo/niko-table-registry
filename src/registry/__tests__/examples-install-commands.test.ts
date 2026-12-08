/**
 * Every example page's install commands must ship what its live examples
 * import. A reader who runs the page's `shadcn add` commands and copies the
 * example code gets a project that builds.
 *
 * - Every `@/components/niko-table/*` file an example imports (following
 *   sibling example imports) is shipped, by `target`, by the closure of the
 *   page's `@niko-table/*` items over `registryDependencies` in `public/r`.
 * - Every `@/components/ui/<name>` it imports is a shadcn dependency in that
 *   closure, or named in a `shadcn add` command on the page.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { describe, expect, it } from "vitest"

const REPO = join(__dirname, "../../..")
const PAGES_DIR = join(REPO, "src/content/docs/examples")
const EXAMPLES = join(REPO, "src/registry/bases/base/examples/niko-table")
const REGISTRY = join(REPO, "public/r")

type Item = { files?: { target?: string }[]; registryDependencies?: string[] }

function item(name: string): Item {
  const file = join(REGISTRY, `${name}.json`)
  if (!existsSync(file)) throw new Error(`No public/r/${name}.json`)
  return JSON.parse(readFileSync(file, "utf8")) as Item
}

/** Shipped niko-table paths (no extension) and shadcn names of `names`. */
function closure(names: string[]) {
  const seen = new Set<string>()
  const files = new Set<string>()
  const ui = new Set<string>()
  const visit = (name: string) => {
    if (seen.has(name)) return
    seen.add(name)
    const it = item(name)
    for (const f of it.files ?? []) {
      const m = f.target?.match(/^components\/niko-table\/(.+)\.tsx?$/)
      if (m) files.add(m[1])
    }
    for (const dep of it.registryDependencies ?? []) {
      // Other registries' URLs (diceui.com/r/sortable.json) are not ours.
      const own =
        dep.match(/niko-table\.com\/r\/([\w-]+)\.json$/) ??
        dep.match(/^@niko-table\/([\w-]+)$/)
      if (own) visit(own[1])
      else ui.add(dep)
    }
  }
  names.forEach(visit)
  return { files, ui }
}

/** `@/components/...` imports of an example and the sibling files it imports. */
function exampleImports(file: string, seen = new Set<string>()): string[] {
  if (seen.has(file)) return []
  seen.add(file)
  const text = readFileSync(file, "utf8")
  const specs = [...text.matchAll(/from\s+["']([^"']+)["']/g)].map(m => m[1])
  return specs.flatMap(spec => {
    if (spec.startsWith("@/components/")) return [spec]
    if (!spec.startsWith(".")) return []
    const base = resolve(dirname(file), spec)
    const next = [`${base}.tsx`, `${base}.ts`].find(existsSync)
    if (!next) throw new Error(`${file}: cannot resolve ${spec}`)
    return exampleImports(next, seen)
  })
}

const pages = readdirSync(PAGES_DIR)
  .filter(name => name.endsWith(".mdx"))
  .map(name => ({ name, text: readFileSync(join(PAGES_DIR, name), "utf8") }))
  .map(page => ({
    ...page,
    demos: [...page.text.matchAll(/demo="niko-table\/([\w-]+)"/g)].map(
      m => m[1],
    ),
  }))
  .filter(page => page.demos.length > 0)

describe("example pages install what their examples import", () => {
  it.each(pages.map(p => [p.name, p] as const))("%s", (_, page) => {
    const words = [
      ...page.text.matchAll(/shadcn@latest add ([^"]+)"/g),
    ].flatMap(m => m[1].trim().split(/\s+/))
    const items = words
      .filter(w => w.startsWith("@niko-table/"))
      .map(w => w.slice("@niko-table/".length))
    const shadcn = new Set(
      words.filter(w => !w.startsWith("@") && !w.startsWith("-")),
    )
    const { files, ui } = closure(items)

    const missing = new Set<string>()
    for (const demo of page.demos) {
      for (const spec of exampleImports(join(EXAMPLES, `${demo}.tsx`))) {
        const nt = spec.match(/^@\/components\/niko-table\/(.+)$/)
        const shad = spec.match(/^@\/components\/ui\/(.+)$/)
        if (nt && !files.has(nt[1])) missing.add(spec)
        if (shad && !ui.has(shad[1]) && !shadcn.has(shad[1])) missing.add(spec)
      }
    }
    expect([...missing].sort()).toEqual([])
  })
})
