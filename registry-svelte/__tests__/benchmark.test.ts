import { expect, it } from "vitest"
import {
  COLUMNS,
  STATUSES,
} from "../../src/registry/svelte/examples/niko-table/benchmark/rows"
import react from "../../src/registry/bases/base/examples/niko-table/benchmark/shared.tsx?raw"
import reactGrid from "../../src/registry/bases/base/examples/niko-table/benchmark-grid.tsx?raw"
import own from "../../src/registry/svelte/examples/niko-table/benchmark/rows.ts?raw"

const squash = (code: string) => code.replace(/\s+/g, " ")
const between = (code: string, start: string, end: string) => {
  const from = code.indexOf(start)
  const to = code.indexOf(end, from)
  if (from < 0 || to < 0) throw new Error(`No "${start}" to "${end}"`)
  // The other trees write "or nothing" where React's asserts.
  return squash(code.slice(from, to)).replace('] ?? ""', "]!")
}

it("measures the same rows and columns as React's benchmark", () => {
  expect(between(own, "const FIRST =", "export type Person")).toBe(
    between(react, "const FIRST =", "export type BenchmarkCommands"),
  )
  expect(between(own, "const PASTE_ROWS", "/** `meta")).toBe(
    between(reactGrid, "const PASTE_ROWS", "const resolveCell") +
      between(reactGrid, "/** What a paste", "const createEmptyRow").replace(
        "const paste",
        "export const paste",
      ),
  )
  expect(COLUMNS).toHaveLength(9)
  expect(COLUMNS.find(({ id }) => id === "status")?.value(1)).toBe(STATUSES[2])
})
