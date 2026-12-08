import { expect, test } from "vitest"

import { parseTsv } from "@/components/niko-table/grid/hooks/use-grid-clipboard"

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
