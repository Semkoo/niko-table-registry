import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import ts from "typescript"
import { describe, expect, it } from "vitest"

/**
 * Framework-free logic the Vue tree copies from the Base UI tree. Only the
 * TanStack package name, the state read below and comments may differ, so a fix on one side has
 * to reach the other.
 */
const SHARED = [
  "build-faceted-options",
  "constants",
  "create-scroll-handler",
  "data-table",
  "data-table-features",
  "filter-functions",
  "filter-prompt",
  "filter-prompt-models",
  "filter-prompt-web-llm",
  "filter-prompt-web-llm.worker",
  "filter-rows",
  "flex-columns",
  "format",
  "measure-row-with-expansion",
  "row-click",
  "row-models",
  "slider-range",
]

/** The same for the grid, where the two trees use other folders. */
const SHARED_GRID: [vue: string, react: string][] = [
  ["types/grid-cell", "types/grid-cell"],
  ["lib/grid-clipboard", "hooks/use-grid-clipboard"],
  ["cells/cell-styles", "cells/cell-styles"],
]

const root = resolve(import.meta.dirname, "../..")
const read = (tree: string, name: string, folder = "lib") =>
  readFileSync(
    resolve(root, `src/registry/${tree}/niko-table/${folder}/${name}.ts`),
    "utf8",
  )

/** The code alone: comments dropped, layout normalized. */
function codeOf(source: string) {
  const file = ts.createSourceFile("x.ts", source, ts.ScriptTarget.Latest, true)
  return ts.createPrinter({ removeComments: true }).printFile(file)
}

/** React's table carries `state`; Vue reads the same slices from `atoms`. */
const REACT_STATE = "const { state, options } = table"
const VUE_STATE = `const { atoms, options } = table
  const state = {
    columnFilters: atoms.columnFilters?.get(),
    globalFilter: atoms.globalFilter?.get(),
  }`

const asVue = (source: string) =>
  source
    .replaceAll("@tanstack/react-table", "@tanstack/vue-table")
    .replace(REACT_STATE, VUE_STATE)
    .replaceAll("table.state.columnSizing", "table.atoms.columnSizing.get()")

describe("logic shared with the React trees", () => {
  it.each(SHARED)("%s is the same code in both trees", name => {
    expect(codeOf(read("vue", name))).toBe(
      codeOf(asVue(read("bases/base", name))),
    )
  })

  it.each(SHARED_GRID)(
    "grid/%s is the same code in both trees",
    (vue, react) => {
      expect(codeOf(read("vue", vue, "grid"))).toBe(
        codeOf(read("bases/base", react, "grid")),
      )
    },
  )

  // React's file has a hook too. The maths is the same.
  it("scaled-scroll has the same maths", () => {
    const declarations = (source: string) => {
      const file = ts.createSourceFile("x.ts", source, ts.ScriptTarget.Latest)
      const printer = ts.createPrinter({ removeComments: true })
      return file.statements
        .filter(node => !ts.isImportDeclaration(node))
        .map(node =>
          printer
            .printNode(ts.EmitHint.Unspecified, node, file)
            .replace(/^export /, ""),
        )
    }
    const react = declarations(read("bases/base", "scaled-scroll"))
    const vue = declarations(read("vue", "scaled-scroll"))
    expect(vue.length).toBeGreaterThan(8)
    expect(vue.filter(code => !react.includes(code))).toEqual([])
  })

  it("ignores comments but not code", () => {
    expect(codeOf("// a\nconst x = 1")).toBe(codeOf("const x = 1 // b"))
    expect(codeOf("const x = 1")).not.toBe(codeOf("const x = 2"))
  })
})
