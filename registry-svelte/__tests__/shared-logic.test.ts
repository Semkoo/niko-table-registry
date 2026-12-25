import { existsSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import ts from "typescript"
import { describe, expect, it } from "vitest"

/**
 * Framework-free logic the Svelte tree copies from the Vue tree, whose own test
 * compares it with React's. Only the TanStack package name, `.js` in imports
 * and comments may differ, so a fix on one side has to reach the other.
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
  "scaled-scroll",
  "slider-range",
]

/** The server of the server-side examples: what the table asks, and the SQL. */
const SHARED_EXAMPLES = [
  "mock-server",
  "products-api",
  "products",
  "server-columns",
  "drizzle-server",
  "drizzle/build-where",
  "drizzle/column-map",
  "drizzle/mock-drizzle",
  "drizzle/types",
]

/**
 * `build-where` without the three things that only Svelte's has, tested in
 * bad-requests.test.ts: a day starts right where clocks change at midnight,
 * and a date in another shape and a yes or no called "constructor" are left
 * out, where Postgres gave an error.
 */
const alike = (source: string) =>
  codeOf(
    source
      .replace("const DAY = 86_400_000\n", "")
      .replace(/function startOfDay\([^]*?\n}\n/, "")
      .replace(/ +if \(column\.dataType\.includes\("date"\)\).*\n/, "")
      .replace(/ +const text = String\(value\)\n(?= +return text ===)/, "")
      .replace(/ +return (\{ true: true|text === "true").*\n/, ""),
  )

/** Still to be copied: a name moves up when its file arrives. */
const TO_COME = [
  "../grid/types/grid-cell",
  "../grid/lib/grid-clipboard",
  "../grid/cells/cell-styles",
]

const root = resolve(import.meta.dirname, "../..")
const pathOf = (tree: string, name: string) =>
  resolve(root, `src/registry/${tree}/niko-table/lib/${name}.ts`)
const read = (tree: string, name: string) =>
  readFileSync(pathOf(tree, name), "utf8")

/** The code alone: comments dropped, layout normalized. */
function codeOf(source: string) {
  const file = ts.createSourceFile("x.ts", source, ts.ScriptTarget.Latest, true)
  return (
    ts
      .createPrinter({ removeComments: true })
      .printFile(file)
      // A longer import breaks over lines, and gets a last comma.
      .replace(/,(\s*[}\])])/g, "$1")
  )
}

const asSvelte = (source: string) =>
  source
    .replaceAll("@tanstack/vue-table", "@tanstack/svelte-table")
    .replaceAll('from "@/components/', 'from "#lib/components/')
    .replace(/(from "(?:\.|#lib\/)[^"]+)"/g, '$1.js"')

describe("logic shared with the Vue tree", () => {
  it.each(SHARED)("%s is the same code in both trees", name => {
    // Firefox lets a sticky header go past 8.9 million pixels. Vue and React
    // still have the taller box.
    const vue = asSvelte(read("vue", name)).replace(
      "MAX_SCROLL_HEIGHT = 15_000_000",
      "MAX_SCROLL_HEIGHT = 8_900_000",
    )
    expect(codeOf(read("svelte", name))).toBe(codeOf(vue))
  })

  it.each(SHARED_EXAMPLES)("%s is the same code in both examples", name => {
    const source = (tree: string) =>
      readFileSync(
        resolve(
          root,
          `src/registry/${tree}/examples/niko-table/shared/${name}.ts`,
        ),
        "utf8",
      )
    expect(alike(source("svelte"))).toBe(alike(asSvelte(source("vue"))))
  })

  it.each(TO_COME)("%s is still to come", name => {
    expect(SHARED).not.toContain(name)
    expect(existsSync(pathOf("vue", name))).toBe(true)
    expect(existsSync(pathOf("svelte", name))).toBe(false)
  })

  it("covers every file Vue shares with React", () => {
    const vueTest = readFileSync(
      resolve(root, "registry-vue/__tests__/shared-logic.test.ts"),
      "utf8",
    )
    const list = /const SHARED = \[([^\]]+)\]/.exec(vueTest)?.[1] ?? ""
    const shared = [...list.matchAll(/"([^"]+)"/g)].map(match => match[1])
    expect(shared.length).toBeGreaterThan(10)
    const known = [...SHARED, ...TO_COME]
    expect(shared.filter(name => !known.includes(name!))).toEqual([])
  })

  it("ignores comments but not code", () => {
    expect(codeOf("// a\nconst x = 1")).toBe(codeOf("const x = 1 // b"))
    expect(codeOf("const x = 1")).not.toBe(codeOf("const x = 2"))
  })
})
