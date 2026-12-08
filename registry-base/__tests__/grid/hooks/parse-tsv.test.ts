import { expect, test } from "vitest"

import {
  parseTsv,
  serializeSelection,
} from "@/components/niko-table/grid/hooks/use-grid-clipboard"

function cell(raw: string) {
  return {
    raw,
    value: raw || null,
    status: raw ? ("valid" as const) : ("empty" as const),
  }
}

test("splits rows and cells, dropping one trailing newline", () => {
  expect(parseTsv("a\tb\r\nc\td\n")).toEqual([
    ["a", "b"],
    ["c", "d"],
  ])
  expect(parseTsv("a\n\n")).toEqual([["a"], [""]])
  expect(parseTsv("a\t")).toEqual([["a", ""]])
  expect(parseTsv("")).toEqual([[""]])
})

test("quoted cells keep tabs, newlines and escaped quotes", () => {
  expect(parseTsv('"x\ty"\t"line1\nline2"\n"say ""hi"""')).toEqual([
    ["x\ty", "line1\nline2"],
    ['say "hi"'],
  ])
})

test("stray quotes in plain text are kept as typed", () => {
  expect(parseTsv('"Best" seller\t5\n6\t7')).toEqual([
    ['"Best" seller', "5"],
    ["6", "7"],
  ])
  expect(parseTsv('"unbalanced\t5\n6\t7\n')).toEqual([
    ['"unbalanced', "5"],
    ["6", "7"],
  ])
  expect(parseTsv('12" ruler\tok')).toEqual([['12" ruler', "ok"]])
})

test("serializeSelection keeps a trailing empty row after parse", () => {
  const rows = [
    { id: "1", a: cell("a") },
    { id: "2", a: cell("b") },
    { id: "3", a: cell("") },
  ]

  const copied = serializeSelection(displayIndex => rows[displayIndex], ["a"], {
    minRow: 0,
    maxRow: 2,
    minColIndex: 0,
    maxColIndex: 0,
  })

  expect(copied).toBe("a\nb\n\n")
  expect(parseTsv(copied)).toEqual([["a"], ["b"], [""]])
})

test("serializeSelection preserves single empty cell copy", () => {
  const rows = [{ id: "1", a: cell("") }]

  const copied = serializeSelection(displayIndex => rows[displayIndex], ["a"], {
    minRow: 0,
    maxRow: 0,
    minColIndex: 0,
    maxColIndex: 0,
  })

  expect(copied).toBe("\n")
  expect(parseTsv(copied)).toEqual([[""]])
})
