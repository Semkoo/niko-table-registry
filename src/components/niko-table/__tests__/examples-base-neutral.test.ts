/**
 * Guards the docs promise that example code is the same on every base (Base
 * UI, Radix UI, React Aria, UI SDK) and installs as the docs say. The live
 * previews run every example on every base (`pnpm test:previews` renders
 * them), but the code blocks in the docs pages never run, and a file no
 * install step ships would still work in the site. Checked: the example
 * files and the tsx/jsx code blocks in the docs pages.
 *
 * - shadcn components come from `@/components/ui/<name>`, never an adapters
 *   folder: every base has its own version of them (the Radix, React Aria
 *   and UI SDK trees), so `render` and `indeterminate` work everywhere.
 * - `indeterminate` only on shadcn's checkbox: the other bases spell it
 *   their own way.
 * - shadcn `tabs` is not used: React Aria's Tabs take different props.
 * - Open state is styled with `aria-expanded`, which every base sets;
 *   `data-panel-open` (Base UI) and `data-[state=open]` (Radix) are not.
 */
import { readFileSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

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

type Source = { name: string; text: string }

const PAGES = mdxFiles(DOCS).map(path => ({
  path,
  text: readFileSync(path, "utf8"),
}))

const SOURCES: Source[] = [
  ...readdirSync(EXAMPLES)
    .filter(name => name.endsWith(".tsx"))
    .map(name => ({
      name: `registry/examples/${name}`,
      text: readFileSync(join(EXAMPLES, name), "utf8"),
    })),
  ...PAGES.flatMap(({ path, text }) => {
    const blocks = [...text.matchAll(/```(?:tsx|jsx)[^\n]*\n([\s\S]*?)```/g)]
    if (!blocks.length) return []
    return [
      {
        name: path.slice(DOCS.length + 1),
        text: blocks.map(m => m[1]).join("\n"),
      },
    ]
  }),
]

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
})
