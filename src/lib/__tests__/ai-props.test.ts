/**
 * The overview pages list each component's props in tables. The assistant
 * quotes them, so a prop that is not in the component's source (renamed,
 * removed, or put under the wrong component) fails here.
 *
 * A documented prop must appear as a word in the file that defines the
 * component, a file it imports, or types.ts. That catches invented, renamed and
 * misplaced props; it does not check types or default values.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const root = join(import.meta.dirname, "../../..")
const tree = join(root, "src/registry/bases/base/niko-table")
const walk = (d: string): string[] =>
  readdirSync(d, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)],
  )
const files = walk(tree).filter(f => /\.tsx?$/.test(f))
const text = new Map(files.map(f => [f, readFileSync(f, "utf8")]))

const PAGES = [
  "niko-table/overview/components",
  "niko-table/overview/core",
  "niko-table/overview/filters",
  "data-grid/overview/components",
  "data-grid/overview/core",
  "data-grid/overview/filters",
]
const NAME = /^(?:DataTable|DataGrid|Grid|Table)[A-Za-z0-9]*$/

/** The component's file, the files it imports, and types.ts, as one text. */
function corpusFor(name: string) {
  const decl = new RegExp(`(?:function|const|class|interface|type) ${name}\\b`)
  const defs = files.filter(f => decl.test(text.get(f) ?? ""))
  if (!defs.length) return null
  const corpus = new Set(defs)
  for (const f of defs) {
    const src = text.get(f) ?? ""
    const imports = [
      ...[...src.matchAll(/from "@\/components\/niko-table\/([^"]+)"/g)].map(
        m => join(tree, m[1]),
      ),
      ...[...src.matchAll(/from "(\.[^"]+)"/g)].map(m => join(f, "..", m[1])),
    ]
    for (const base of imports)
      for (const ext of [".ts", ".tsx"])
        if (existsSync(base + ext)) corpus.add(base + ext)
  }
  corpus.add(join(tree, "types.ts"))
  return [...corpus].map(f => text.get(f) ?? "").join("\n")
}

/** [component names, prop] for every row of every props table. */
function documentedProps() {
  const out: { page: string; comps: string[]; prop: string }[] = []
  for (const page of PAGES) {
    let comps: string[] = []
    let inTable = false
    for (const line of readFileSync(
      join(root, "src/content/docs", `${page}.mdx`),
      "utf8",
    ).split("\n")) {
      const heading = line.match(/^#{2,5}\s+(.+?)\s*$/)?.[1]
      const prose = /^`[A-Za-z]+`[^|]*\bprops:?\s*$/.test(line)
        ? line
        : undefined // "`DataGridStatusBar` props:"
      if (heading || prose) {
        inTable = false
        const names = [
          ...(heading ?? prose ?? "").matchAll(/`?([A-Za-z][A-Za-z0-9]*)`?/g),
        ].map(m => m[1])
        const components = names.filter(n => NAME.test(n))
        // "A / B" or "A, B" names several components; "Props" and friends keep the current ones.
        if (components.length && (prose || components.length === names.length))
          comps = components
        continue
      }
      if (/^\|\s*(Name|Prop)\s*\|/.test(line)) inTable = true
      else if (!line.startsWith("|")) inTable = false
      else if (inTable && !/^\|\s*-/.test(line)) {
        const prop = line.match(/^\|\s*`([A-Za-z_$][\w$]*)/)?.[1]
        if (prop && comps.length) out.push({ page, comps, prop })
      }
    }
  }
  return out
}

describe("documented props exist in the source", () => {
  const rows = documentedProps()

  it("reads a real number of props", () => {
    expect(rows.length).toBeGreaterThan(400)
  })

  it("every prop in the overview tables is in its component's source", () => {
    const missing = rows
      .filter(r => {
        const corpora = r.comps
          .map(corpusFor)
          .filter((c): c is string => c !== null)
        return (
          corpora.length > 0 &&
          !corpora.some(c => new RegExp(`\\b${r.prop}\\b`).test(c))
        )
      })
      .map(r => `${r.page}: ${r.comps.join(" / ")}.${r.prop}`)
    expect([...new Set(missing)]).toEqual([])
  })
})
