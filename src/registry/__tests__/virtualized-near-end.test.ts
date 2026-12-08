import { describe, expect, it } from "vitest"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"

const bases = ["base", "radix", "aria", "ui-sdk"] as const
const files = [
  "data-table-virtualized-structure.tsx",
  "data-table-virtualized-row-dnd-structure.tsx",
  "data-table-virtualized-column-dnd-structure.tsx",
]

describe("virtualized near-end prefetch", () => {
  for (const base of bases) {
    for (const file of files) {
      it(`tracks fired row counts in ${base}/${file}`, () => {
        const path = resolve(
          process.cwd(),
          "src/registry/bases",
          base,
          "niko-table/core",
          file,
        )
        const source = readFileSync(path, "utf8")

        expect(source).toContain("const lastFiredCountRef")
        expect(source).toContain("rows.length !== lastFiredCountRef.current")
        expect(source).toContain("lastFiredCountRef.current = rows.length")
        expect(source).not.toContain("wasNearEndRef")
      })
    }
  }
})
