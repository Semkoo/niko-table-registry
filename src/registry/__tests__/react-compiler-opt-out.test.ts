/**
 * TanStack keeps one `table`, `column` and `row` object and changes it in
 * place. The React Compiler sees the same object and reuses the old result, so
 * a filter button kept its old value and rows kept old cells. Niko Table does
 * its own memoization, so every file the compiler would touch opts out.
 */
import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import ts from "typescript"
import { describe, expect, it } from "vitest"

const BASES = join(__dirname, "../bases")

/** The directives at the top of a file, which is where React reads them. */
function directives(path: string, text: string) {
  const { statements } = ts.createSourceFile(path, text, ts.ScriptTarget.Latest)
  const end = statements.findIndex(
    s => !ts.isExpressionStatement(s) || !ts.isStringLiteral(s.expression),
  )
  return statements
    .slice(0, end)
    .map(
      s => ((s as ts.ExpressionStatement).expression as ts.StringLiteral).text,
    )
}

describe.each(readdirSync(BASES))("%s", base => {
  it("opts every component and hook file out of the React Compiler", () => {
    const tree = join(BASES, base, "niko-table")
    const missing = readdirSync(tree, { recursive: true, encoding: "utf8" })
      .filter(file => /\.tsx?$/.test(file))
      .filter(file => {
        const text = readFileSync(join(tree, file), "utf8")
        const hasReactCode =
          file.endsWith(".tsx") || /(function|const) use[A-Z]/.test(text)
        return hasReactCode && !directives(file, text).includes("use no memo")
      })
    expect(missing).toEqual([])
  })

  it("opts custom group rows in blocks and examples out too", () => {
    const missing = ["blocks", "examples"].flatMap(folder =>
      readdirSync(join(BASES, base, folder), {
        recursive: true,
        encoding: "utf8",
      })
        .filter(file => file.endsWith(".tsx"))
        .filter(file => {
          const text = readFileSync(join(BASES, base, folder, file), "utf8")
          return (
            text.includes("useDataTableGroupRow") &&
            !text.includes('"use no memo"')
          )
        }),
    )
    expect(missing).toEqual([])
  })
})
