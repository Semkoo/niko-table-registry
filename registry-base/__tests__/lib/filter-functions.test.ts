import { describe, expect, it } from "vitest"

import type {
  ExtendedColumnFilter,
  FilterOperator,
} from "@/components/niko-table/types"
import { FILTER_OPERATORS } from "@/components/niko-table/lib/constants"
import {
  dateRangeFilter,
  extendedFilter,
  globalFilter,
  numberRangeFilter,
} from "@/components/niko-table/lib/filter-functions"

type Fn = (
  row: never,
  columnId: string,
  filterValue: unknown,
  addMeta: () => void,
) => boolean

/** Run a filter fn against one cell value in column "c". */
function run(fn: unknown, cell: unknown, filterValue: unknown): boolean {
  const row = { getValue: () => cell } as never
  return (fn as Fn)(row, "c", filterValue, () => {})
}

const rule = (
  operator: FilterOperator,
  value: unknown,
  variant = "text",
): ExtendedColumnFilter<unknown> =>
  ({
    id: "c",
    filterId: "f",
    operator,
    value,
    variant,
    joinOperator: "and",
  }) as unknown as ExtendedColumnFilter<unknown>

// Local midnight of Jul 10 2026: what the calendar hands the filter.
const jul10 = new Date(2026, 6, 10).getTime()
const jul10Noon = new Date(2026, 6, 10, 12)
const jul11Noon = new Date(2026, 6, 11, 12)

describe("date filters compare whole days", () => {
  const date = (op: FilterOperator, value: unknown) => rule(op, value, "date")

  it("keeps the picked day for on-or-before / on-or-after / between", () => {
    expect(
      run(
        dateRangeFilter,
        jul10Noon,
        date(FILTER_OPERATORS.LTE, String(jul10)),
      ),
    ).toBe(true)
    expect(
      run(
        dateRangeFilter,
        jul10Noon,
        date(FILTER_OPERATORS.GTE, String(jul10)),
      ),
    ).toBe(true)
    expect(
      run(
        dateRangeFilter,
        jul10Noon,
        date(FILTER_OPERATORS.BETWEEN, [
          String(jul10 - 9 * 864e5),
          String(jul10),
        ]),
      ),
    ).toBe(true)
  })

  it("leaves the picked day out of before / after", () => {
    expect(
      run(dateRangeFilter, jul10Noon, date(FILTER_OPERATORS.GT, String(jul10))),
    ).toBe(false)
    expect(
      run(dateRangeFilter, jul10Noon, date(FILTER_OPERATORS.LT, String(jul10))),
    ).toBe(false)
    expect(
      run(dateRangeFilter, jul11Noon, date(FILTER_OPERATORS.GT, String(jul10))),
    ).toBe(true)
  })

  it("a one-day range from the range picker keeps that day", () => {
    expect(run(dateRangeFilter, jul10Noon, [jul10, jul10])).toBe(true)
    expect(run(dateRangeFilter, jul11Noon, [jul10, jul10])).toBe(false)
  })

  it("a blank date cell is empty: only negative operators keep it", () => {
    const blank = (operator: FilterOperator) =>
      run(dateRangeFilter, "", date(operator, String(jul10)))
    expect(blank(FILTER_OPERATORS.NEQ)).toBe(true)
    expect(blank(FILTER_OPERATORS.EQ)).toBe(false)
    expect(blank(FILTER_OPERATORS.GTE)).toBe(false)
    // Spaces only count as blank too.
    expect(
      run(dateRangeFilter, "  ", date(FILTER_OPERATORS.NEQ, String(jul10))),
    ).toBe(true)
    // Same answer as a null cell.
    expect(
      run(dateRangeFilter, null, date(FILTER_OPERATORS.NEQ, String(jul10))),
    ).toBe(true)
  })

  it("matches string date cells", () => {
    expect(
      run(
        dateRangeFilter,
        "2026-07-10",
        date(FILTER_OPERATORS.EQ, String(jul10)),
      ),
    ).toBe(true)
    expect(
      run(
        dateRangeFilter,
        "2026-07-11",
        date(FILTER_OPERATORS.GTE, String(jul10)),
      ),
    ).toBe(true)
    expect(
      run(
        dateRangeFilter,
        "not a date",
        date(FILTER_OPERATORS.EQ, String(jul10)),
      ),
    ).toBe(false)
  })

  it("OR filters in globalFilter use the same day rules", () => {
    const row = { getValue: () => jul10Noon } as never
    const value = {
      filters: [date(FILTER_OPERATORS.LTE, String(jul10))],
      joinOperator: "or",
    }
    expect((globalFilter as Fn)(row, "c", value, () => {})).toBe(true)
  })
})

describe("array cells (tags)", () => {
  const tags = ["a", "b"]
  it("is / has any of match when any value matches", () => {
    expect(run(extendedFilter, tags, rule(FILTER_OPERATORS.IN, ["a"]))).toBe(
      true,
    )
    expect(run(extendedFilter, tags, rule(FILTER_OPERATORS.EQ, "b"))).toBe(true)
    expect(run(extendedFilter, tags, rule(FILTER_OPERATORS.IN, ["z"]))).toBe(
      false,
    )
  })
  it("is not / has none of match when no value matches", () => {
    expect(
      run(extendedFilter, tags, rule(FILTER_OPERATORS.NOT_IN, ["a"])),
    ).toBe(false)
    expect(run(extendedFilter, tags, rule(FILTER_OPERATORS.NEQ, "z"))).toBe(
      true,
    )
  })
  it("an empty array counts as empty", () => {
    expect(run(extendedFilter, [], rule(FILTER_OPERATORS.EMPTY, ""))).toBe(true)
    expect(
      run(extendedFilter, tags, rule(FILTER_OPERATORS.NOT_EMPTY, "")),
    ).toBe(true)
  })
})

describe("empty cells", () => {
  it("are kept by the negative operators", () => {
    expect(
      run(extendedFilter, null, rule(FILTER_OPERATORS.NEQ, "archived")),
    ).toBe(true)
    expect(
      run(extendedFilter, null, rule(FILTER_OPERATORS.NOT_IN, ["archived"])),
    ).toBe(true)
    expect(
      run(extendedFilter, undefined, rule(FILTER_OPERATORS.NOT_ILIKE, "x")),
    ).toBe(true)
  })
  it("are dropped by the positive operators", () => {
    expect(
      run(extendedFilter, null, rule(FILTER_OPERATORS.EQ, "archived")),
    ).toBe(false)
    expect(run(extendedFilter, null, rule(FILTER_OPERATORS.ILIKE, "x"))).toBe(
      false,
    )
  })
})

describe("number range (slider)", () => {
  it("float noise does not push a value past a bound", () => {
    // 0.1 + 0.2 is 0.30000000000000004; the slider's top stop is 0.3.
    expect(run(numberRangeFilter, 0.1 + 0.2, [0, 0.3])).toBe(true)
    expect(run(numberRangeFilter, 0.31, [0, 0.3])).toBe(false)
  })

  it("a 13-digit value on a bound still matches", () => {
    const bounds = [1000000000001, 1000000000010]
    expect(run(numberRangeFilter, 1000000000001, bounds)).toBe(true)
    expect(run(numberRangeFilter, 1000000000000, bounds)).toBe(false)
  })
})

describe("blank values are not 0 (#500)", () => {
  it.each([null, undefined, ""])("%j is in no number range", blank => {
    const between = rule(FILTER_OPERATORS.BETWEEN, ["0", "50"], "range")
    expect(run(numberRangeFilter, blank, [0, 50])).toBe(false)
    expect(run(numberRangeFilter, blank, between)).toBe(false)
    for (const op of [FILTER_OPERATORS.LT, FILTER_OPERATORS.LTE])
      expect(run(numberRangeFilter, blank, rule(op, "10", "number"))).toBe(
        false,
      )
    const not = rule(FILTER_OPERATORS.NEQ, "10", "number")
    expect(run(numberRangeFilter, blank, not)).toBe(true)
  })

  it("keeps a real 0", () => {
    expect(run(numberRangeFilter, 0, [0, 50])).toBe(true)
    expect(run(numberRangeFilter, "0", [0, 50])).toBe(true)
  })
})

describe("NEQ is the opposite of EQ", () => {
  it.each([
    [true, "true"],
    [true, "false"],
    [false, "false"],
    ["true", true],
    [5, "5"],
    [5, "6"],
    ["Nike", "nike"],
    [new Date(2026, 0, 2, 9), String(new Date(2026, 0, 2).getTime())],
  ])("cell %s, value %s", (cell, value) => {
    const eq = run(extendedFilter, cell, rule(FILTER_OPERATORS.EQ, value))
    const neq = run(extendedFilter, cell, rule(FILTER_OPERATORS.NEQ, value))
    expect(neq).toBe(!eq)
  })
})

describe.each(["", "  "])("a blank cell %j is not 0", cell => {
  it("in a range", () => {
    expect(run(extendedFilter, cell, [0, 10])).toBe(false)
    expect(run(numberRangeFilter, cell, [0, 10])).toBe(false)
    expect(run(extendedFilter, "0", [0, 10])).toBe(true)
  })

  it.each([
    [FILTER_OPERATORS.BETWEEN, ["0", "10"]],
    [FILTER_OPERATORS.LT, "5"],
    [FILTER_OPERATORS.LTE, "5"],
    [FILTER_OPERATORS.GT, "-5"],
    [FILTER_OPERATORS.GTE, "0"],
    [FILTER_OPERATORS.EQ, 0],
  ])("with %s", (operator, value) => {
    const filter = rule(operator, value, "number")
    expect(run(extendedFilter, cell, filter)).toBe(false)
    expect(run(extendedFilter, "0", filter)).toBe(true)
  })
})
