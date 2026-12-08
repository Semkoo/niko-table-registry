/**
 * Guards the docs promise that example code is the same on every base (Base
 * UI, Radix UI, React Aria, UI SDK) and installs as the docs say. The live
 * previews run every example on every base (`pnpm test:previews` renders
 * them), but the code blocks in the docs pages never run, and a file no
 * install step ships would still work in the site. Checked: the example
 * files and the tsx/jsx code blocks in the docs pages.
 *
 * - shadcn components come from `@/components/ui/<name>`, never an adapters
 *   folder: every base has its own version of them (the Radix tree, the
 *   React Aria and UI SDK builds), so `render` and `indeterminate` work
 *   everywhere.
 * - `indeterminate` only on shadcn's checkbox: the other bases spell it
 *   their own way.
 * - shadcn `tabs` is not used: React Aria's Tabs take different props.
 * - Open state is styled with `aria-expanded`, which every base sets;
 *   `data-panel-open` (Base UI) and `data-[state=open]` (Radix) are not.
 * - On React Aria and UI SDK, every adapter a source's imports point at is
 *   shipped by `data-table-core` or by an item its docs page tells readers to
 *   install.
 */
import { readFileSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import registry from "../../../../registry.json"
import { adapterNames } from "../../../../scripts/build-registry-variants.mjs"

const REPO = join(__dirname, "../../../..")
const EXAMPLES = join(REPO, "src/registry/new-york/examples/niko-table")
const DOCS = join(REPO, "src/content/docs")

function mdxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(entry => {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) return mdxFiles(full)
    return entry.endsWith(".mdx") ? [full] : []
  })
}

type Source = { name: string; text: string; items: Set<string> }

/** Registry items a docs page tells readers to install. */
function itemsOf(page: string): Set<string> {
  return new Set(
    [...page.matchAll(/@niko-table\/([a-z-]+)|\/r\/([a-z-]+)\.json/g)].map(
      m => m[1] ?? m[2]!,
    ),
  )
}

const PAGES = mdxFiles(DOCS).map(path => ({
  path,
  text: readFileSync(path, "utf8"),
}))

const SOURCES: Source[] = [
  ...readdirSync(EXAMPLES)
    .filter(name => name.endsWith(".tsx"))
    .map(name => {
      const demo = `demo="niko-table/${name.replace(/\.tsx$/, "")}"`
      const items = new Set(
        PAGES.filter(page => page.text.includes(demo)).flatMap(page => [
          ...itemsOf(page.text),
        ]),
      )
      return {
        name: `registry/examples/${name}`,
        text: readFileSync(join(EXAMPLES, name), "utf8"),
        items,
      }
    }),
  ...PAGES.flatMap(({ path, text }) => {
    const blocks = [...text.matchAll(/```(?:tsx|jsx)[^\n]*\n([\s\S]*?)```/g)]
    if (!blocks.length) return []
    return [
      {
        name: path.slice(DOCS.length + 1),
        text: blocks.map(m => m[1]).join("\n"),
        items: itemsOf(text),
      },
    ]
  }),
]

/** Adapters an item ships in build `dir`, its registry dependencies included. */
function shippedBy(
  dir: string,
  name: string,
  seen = new Set<string>(),
): Set<string> {
  if (seen.has(name) || !registry.items.some(i => i.name === name))
    return new Set()
  const item: {
    files: { path: string }[]
    registryDependencies?: string[]
  } = JSON.parse(readFileSync(join(REPO, `public/${dir}/${name}.json`), "utf8"))
  seen.add(name)
  const shipped = new Set(
    item.files
      .map(f => /niko-table\/adapters\/([a-z-]+)\.tsx$/.exec(f.path)?.[1])
      .filter((p): p is string => p != null),
  )
  for (const dep of item.registryDependencies ?? []) {
    const nested = /\/r(?:-[a-z-]+)?\/([a-z-]+)\.json$/.exec(dep)?.[1]
    if (nested) for (const p of shippedBy(dir, nested, seen)) shipped.add(p)
  }
  return shipped
}

function offenders(test: (source: Source) => boolean): string[] {
  return SOURCES.filter(test).map(({ name }) => name)
}

describe("examples are base-neutral", () => {
  it("scans every example and the docs code blocks", () => {
    expect(
      SOURCES.filter(s => s.name.startsWith("registry/examples/")).length,
    ).toBe(readdirSync(EXAMPLES).filter(n => n.endsWith(".tsx")).length)
    expect(SOURCES.some(s => s.name.endsWith(".mdx"))).toBe(true)
  })

  it("import shadcn components from components/ui, never adapters", () => {
    expect(
      offenders(({ text }) => text.includes("niko-table/adapters")),
    ).toEqual([])
  })

  it("pass indeterminate only to shadcn's checkbox", () => {
    const ui = 'from "@/components/ui/checkbox"'
    expect(
      offenders(
        ({ text }) => /\bindeterminate=\{/.test(text) && !text.includes(ui),
      ),
    ).toEqual([])
  })

  it("never use shadcn tabs", () => {
    expect(
      offenders(({ text }) => text.includes('from "@/components/ui/tabs"')),
    ).toEqual([])
  })

  it("style open state with aria-expanded only", () => {
    expect(
      offenders(
        ({ text }) =>
          text.includes("data-panel-open") ||
          text.includes("data-[state=open]"),
      ),
    ).toEqual([])
  })

  it.each([
    ["aria", "r-aria"],
    ["ui-sdk", "r-ui-sdk"],
  ])("on %s, only import adapters that an install step ships", (base, dir) => {
    const adapters = adapterNames(base)
    const missing = SOURCES.flatMap(({ name, text, items }) => {
      const shipped = new Set(
        ["data-table-core", ...items].flatMap(item => [
          ...shippedBy(dir, item),
        ]),
      )
      const imported = text.matchAll(/from "@\/components\/ui\/([a-z-]+)"/g)
      return [...imported]
        .map(m => m[1]!)
        .filter(p => adapters.has(p) && !shipped.has(p))
        .map(p => `${name}: ${p}`)
    })
    expect([...new Set(missing)]).toEqual([])
  })
})
