/**
 * Guards the docs promise that example code is the same on every base (Base
 * UI, Radix UI, React Aria, UI SDK) and installs as the docs say. The live
 * previews run every example on every base (`pnpm test:previews` renders
 * them), but the code blocks in the docs pages never run, and a file no
 * install step ships would still work in the site. Checked: the example
 * files and the tsx/jsx code blocks in the docs pages.
 *
 * - Trigger-bearing shadcn components come from
 *   `@/components/niko-table/primitives/<name>` (each base's build swaps them,
 *   so `render` and `indeterminate` work everywhere), never `@/components/ui`.
 * - `indeterminate` only with Niko Table's checkbox primitive.
 * - shadcn `tabs` is not used: React Aria's Tabs take different props.
 * - Open state is styled with `aria-expanded`, which every base sets;
 *   `data-panel-open` (Base UI) and `data-[state=open]` (Radix) are not.
 * - Every primitive a source imports is shipped by `data-table-core` or by an
 *   item its docs page tells readers to install.
 */
import { readFileSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import registry from "../../../../registry.json"

const REPO = join(__dirname, "../../../..")
const EXAMPLES = join(REPO, "src/registry/new-york/examples/niko-table")
const DOCS = join(REPO, "src/content/docs")

const PRIMITIVES = [
  "button",
  "calendar",
  "checkbox",
  "command",
  "context-menu",
  "dialog",
  "dropdown-menu",
  "popover",
  "select",
  "sheet",
  "slider",
  "tooltip",
]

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

/** Primitives an item ships, its registry dependencies included. */
function shippedBy(name: string, seen = new Set<string>()): Set<string> {
  const item = registry.items.find(i => i.name === name)
  if (!item || seen.has(name)) return new Set()
  seen.add(name)
  const shipped = new Set(
    item.files
      .map(f => /niko-table\/primitives\/([a-z-]+)\.tsx$/.exec(f.path)?.[1])
      .filter((p): p is string => p != null),
  )
  for (const dep of item.registryDependencies ?? []) {
    const nested = /\/r\/([a-z-]+)\.json$/.exec(dep)?.[1]
    if (nested) for (const p of shippedBy(nested, seen)) shipped.add(p)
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

  it("import trigger-bearing components through niko-table primitives", () => {
    const direct = new RegExp(
      `from "@/components/ui/(${PRIMITIVES.join("|")})"`,
    )
    expect(offenders(({ text }) => direct.test(text))).toEqual([])
  })

  it("pass indeterminate only to Niko Table's checkbox", () => {
    const niko = 'from "@/components/niko-table/primitives/checkbox"'
    expect(
      offenders(
        ({ text }) => /\bindeterminate=\{/.test(text) && !text.includes(niko),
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

  it("only import primitives that an install step ships", () => {
    const missing = SOURCES.flatMap(({ name, text, items }) => {
      const shipped = new Set(
        ["data-table-core", ...items].flatMap(item => [...shippedBy(item)]),
      )
      const imported = text.matchAll(
        /from "@\/components\/niko-table\/primitives\/([a-z-]+)"/g,
      )
      return [...imported]
        .map(m => m[1]!)
        .filter(p => !shipped.has(p))
        .map(p => `${name}: ${p}`)
    })
    expect([...new Set(missing)]).toEqual([])
  })
})
