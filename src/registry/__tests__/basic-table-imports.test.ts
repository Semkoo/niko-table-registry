/**
 * A table without a row menu must not load the menu code (about a third of a
 * basic table's bundle). Follows every runtime import of the table bodies and
 * checks that none reaches a menu.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { dirname, join, relative } from "node:path"
import ts from "typescript"
import { describe, expect, it } from "vitest"

const BASES_DIR = join(__dirname, "../bases")

const ENTRIES = [
  "core/data-table-root.tsx",
  "core/data-table.tsx",
  "core/data-table-structure.tsx",
  "core/data-table-virtualized-structure.tsx",
  "core/data-table-row-dnd-structure.tsx",
  "core/data-table-column-dnd-structure.tsx",
  "core/data-table-virtualized-row-dnd-structure.tsx",
  "core/data-table-virtualized-column-dnd-structure.tsx",
  "grid/core/data-grid.tsx",
]

/** Import paths `file` keeps at runtime (type-only imports are dropped). */
function runtimeImports(file: string): string[] {
  const js = ts.transpileModule(readFileSync(file, "utf8"), {
    fileName: file,
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ESNext,
    },
  }).outputText
  return ts.preProcessFile(js).importedFiles.map(({ fileName }) => fileName)
}

/** Every Niko Table file and shadcn component reachable from `entry`. */
function reachable(tree: string, entry: string): Set<string> {
  const seen = new Set<string>()
  const queue = [join(tree, entry)]
  for (const file of queue) {
    if (seen.has(file)) continue
    seen.add(file)
    for (const path of runtimeImports(file)) {
      if (path.startsWith("@/components/ui/")) seen.add(path)
      const target = path.startsWith("@/components/niko-table/")
        ? join(tree, path.slice("@/components/niko-table/".length))
        : path.startsWith(".")
          ? join(dirname(file), path)
          : undefined
      if (!target) continue
      const found = [`${target}.tsx`, `${target}.ts`].find(existsSync)
      if (!found) throw new Error(`${file} imports ${path}, not found`)
      queue.push(found)
    }
  }
  return new Set(
    [...seen].map(p => (p.startsWith("@") ? p : relative(tree, p))),
  )
}

describe.each(readdirSync(BASES_DIR))("%s", base => {
  const tree = join(BASES_DIR, base, "niko-table")

  it.each(ENTRIES)("%s does not load a menu", entry => {
    const files = [...reachable(tree, entry)]
    expect(files.length).toBeGreaterThan(3)
    expect(
      files.filter(
        f => /-menu(-slot)?(\.tsx)?$/.test(f) && !f.startsWith("hooks/"),
      ),
    ).toEqual([])
  })

  it("sees the menu through the slot", () => {
    expect(
      reachable(tree, "components/data-table-row-context-menu-slot.tsx"),
    ).toContain("@/components/ui/context-menu")
  })
})
