import { describe, expect, it, vi } from "vitest"

import {
  expandMergedEqualityFilters,
  getCompatibleFilterValueForOperator,
  processFiltersForLogic,
} from "@/components/niko-table/lib/data-table"
import {
  FILTER_OPERATORS,
  FILTER_VARIANTS,
  JOIN_OPERATORS,
} from "@/components/niko-table/lib/constants"
import {
  dateRangeFilter,
  extendedFilter,
  globalFilter,
  numberRangeFilter,
} from "@/components/niko-table/lib/filter-functions"
import type { ExtendedColumnFilter } from "@/components/niko-table/types"

type Row = { brand: string; category: string }

function eq(
  id: keyof Row,
  value: string,
  joinOperator: (typeof JOIN_OPERATORS)[keyof typeof JOIN_OPERATORS],
): ExtendedColumnFilter<Row> {
  return {
    id: id as Extract<keyof Row, string>,
    value,
    variant: FILTER_VARIANTS.SELECT,
    operator: FILTER_OPERATORS.EQ,
    filterId: `${id}-${value}`,
    joinOperator,
  }
}

function inFilter(
  id: keyof Row,
  value: string[],
  joinOperator: (typeof JOIN_OPERATORS)[keyof typeof JOIN_OPERATORS],
): ExtendedColumnFilter<Row> {
  return {
    id: id as Extract<keyof Row, string>,
    value,
    variant: FILTER_VARIANTS.MULTI_SELECT,
    operator: FILTER_OPERATORS.IN,
    filterId: `${id}-in`,
    joinOperator,
  }
}

/** The rows the table keeps after writing `result` the way the examples do. */
function matching(
  result: ReturnType<typeof processFiltersForLogic<Row>>,
  rows: Row[],
): Row[] {
  type Fn = (
    row: never,
    id: string,
    value: unknown,
    meta: () => void,
  ) => boolean
  return rows.filter(data => {
    const row = { getValue: (id: keyof Row) => data[id] } as never
    if (result.shouldUseGlobalFilter) {
      const value = {
        filters: result.processedFilters,
        joinOperator: result.joinOperator,
      }
      return (globalFilter as Fn)(row, "brand", value, () => {})
    }
    return result.processedFilters.every(filter =>
      (extendedFilter as Fn)(row, filter.id, filter, () => {}),
    )
  })
}

describe("processFiltersForLogic — same-column equality collapse", () => {
  it("collapses two same-column 'is' filters into a single IN entry kept in columnFilters", () => {
    const filters = [
      eq("brand", "samsung", JOIN_OPERATORS.AND),
      eq("brand", "adidas", JOIN_OPERATORS.OR),
    ]

    const result = processFiltersForLogic(filters)

    // The faceted dropdown reads columnFilters, so this MUST stay out of globalFilter.
    expect(result.shouldUseGlobalFilter).toBe(false)
    expect(result.processedFilters).toHaveLength(1)

    const merged = result.processedFilters[0]
    expect(merged.id).toBe("brand")
    expect(merged.operator).toBe(FILTER_OPERATORS.IN)
    expect(merged.variant).toBe(FILTER_VARIANTS.MULTI_SELECT)
    expect(merged.value).toEqual(["samsung", "adidas"])
  })

  it("dedupes and flattens existing IN values when merging", () => {
    const filters: ExtendedColumnFilter<Row>[] = [
      {
        id: "brand",
        value: ["samsung", "adidas"],
        variant: FILTER_VARIANTS.MULTI_SELECT,
        operator: FILTER_OPERATORS.IN,
        filterId: "brand-in",
        joinOperator: JOIN_OPERATORS.AND,
      },
      eq("brand", "adidas", JOIN_OPERATORS.OR),
      eq("brand", "apple", JOIN_OPERATORS.OR),
    ]

    const result = processFiltersForLogic(filters)

    expect(result.shouldUseGlobalFilter).toBe(false)
    expect(result.processedFilters).toHaveLength(1)
    expect(result.processedFilters[0].value).toEqual([
      "samsung",
      "adidas",
      "apple",
    ])
  })

  it("still routes genuine cross-column OR to globalFilter", () => {
    const filters = [
      eq("brand", "samsung", JOIN_OPERATORS.AND),
      eq("category", "electronics", JOIN_OPERATORS.OR),
    ]

    const result = processFiltersForLogic(filters)

    expect(result.shouldUseGlobalFilter).toBe(true)
  })

  it("does NOT collapse same-column filters when an operator is non-equality", () => {
    const filters: ExtendedColumnFilter<Row>[] = [
      eq("brand", "samsung", JOIN_OPERATORS.AND),
      {
        id: "brand",
        value: "adi",
        variant: FILTER_VARIANTS.TEXT,
        operator: FILTER_OPERATORS.ILIKE,
        filterId: "brand-ilike",
        joinOperator: JOIN_OPERATORS.OR,
      },
    ]

    const result = processFiltersForLogic(filters)

    // Can't express "is X OR contains Y" as a faceted multi-select → keep OR/globalFilter.
    expect(result.shouldUseGlobalFilter).toBe(true)
    expect(result.processedFilters).toHaveLength(2)
  })

  it("does NOT collapse same-column filters interleaved with another column", () => {
    // "brand=apple AND category=clothing OR brand=samsung" evaluates as
    // (apple ∧ clothing) ∨ samsung under the mixed-filter precedence rules.
    // Merging the two brands across the category filter would change it to
    // (apple ∨ samsung) ∧ clothing — a different result — so it must not merge.
    const filters = [
      eq("brand", "apple", JOIN_OPERATORS.AND),
      eq("category", "clothing", JOIN_OPERATORS.AND),
      eq("brand", "samsung", JOIN_OPERATORS.OR),
    ]

    const result = processFiltersForLogic(filters)

    expect(result.shouldUseGlobalFilter).toBe(true) // stays MIXED, not collapsed
    expect(result.processedFilters).toHaveLength(3)
    const brandFilters = result.processedFilters.filter(f => f.id === "brand")
    expect(brandFilters).toHaveLength(2)
    expect(brandFilters.every(f => f.operator === FILTER_OPERATORS.EQ)).toBe(
      true,
    )
  })

  it("does NOT collapse a same-column run with an AND neighbour after it (#375)", () => {
    // apple OR (samsung AND clothing): an Apple shoe still matches.
    const filters = [
      eq("brand", "apple", JOIN_OPERATORS.AND),
      eq("brand", "samsung", JOIN_OPERATORS.OR),
      eq("category", "clothing", JOIN_OPERATORS.AND),
    ]

    const result = processFiltersForLogic(filters)

    expect(result.processedFilters).toBe(filters)
    expect(result.shouldUseGlobalFilter).toBe(true)
    expect(
      matching(result, [
        { brand: "apple", category: "shoes" },
        { brand: "samsung", category: "shoes" },
        { brand: "samsung", category: "clothing" },
      ]),
    ).toEqual([
      { brand: "apple", category: "shoes" },
      { brand: "samsung", category: "clothing" },
    ])
  })

  it("does NOT collapse a same-column run with an AND neighbour before it", () => {
    const filters = [
      eq("category", "clothing", JOIN_OPERATORS.AND),
      eq("brand", "apple", JOIN_OPERATORS.AND),
      eq("brand", "samsung", JOIN_OPERATORS.OR),
    ]

    expect(processFiltersForLogic(filters).processedFilters).toBe(filters)
  })

  it("collapses a run when every neighbour joins with OR", () => {
    const filters = [
      eq("brand", "apple", JOIN_OPERATORS.AND),
      eq("brand", "samsung", JOIN_OPERATORS.OR),
      eq("category", "clothing", JOIN_OPERATORS.OR),
    ]

    const result = processFiltersForLogic(filters)

    expect(result.processedFilters).toHaveLength(2)
    expect(result.processedFilters[0]).toMatchObject({
      operator: FILTER_OPERATORS.IN,
      value: ["apple", "samsung"],
    })
  })

  it("never rewrites AND: brand is Nike AND brand is Adidas matches nothing", () => {
    const filters = [
      eq("brand", "nike", JOIN_OPERATORS.AND),
      eq("brand", "adidas", JOIN_OPERATORS.AND),
    ]

    const result = processFiltersForLogic(filters)

    // Two values for one column: columnFilters can't hold both, so mixed.
    expect(result.shouldUseGlobalFilter).toBe(true)
    expect(result.processedFilters).toBe(filters)
    expect(
      matching(result, [
        { brand: "nike", category: "shoes" },
        { brand: "adidas", category: "shoes" },
      ]),
    ).toEqual([])
  })

  it("reads (1 AND 2) OR (3 AND 4) on reused columns as SQL does", () => {
    const filters = [
      eq("brand", "apple", JOIN_OPERATORS.AND),
      eq("category", "phones", JOIN_OPERATORS.AND),
      eq("brand", "samsung", JOIN_OPERATORS.OR),
      eq("category", "laptops", JOIN_OPERATORS.AND),
    ]

    const result = processFiltersForLogic(filters)

    expect(result.processedFilters).toBe(filters)
    expect(
      matching(result, [
        { brand: "apple", category: "phones" },
        { brand: "apple", category: "laptops" },
        { brand: "samsung", category: "phones" },
        { brand: "samsung", category: "laptops" },
      ]),
    ).toEqual([
      { brand: "apple", category: "phones" },
      { brand: "samsung", category: "laptops" },
    ])
  })

  it("keeps a faceted IN plus a category AND filter in columnFilters", () => {
    const filters: ExtendedColumnFilter<Row>[] = [
      inFilter("brand", ["nike", "adidas"], JOIN_OPERATORS.AND),
      eq("category", "clothing", JOIN_OPERATORS.AND),
    ]

    const result = processFiltersForLogic(filters)

    expect(result.shouldUseGlobalFilter).toBe(false)
    expect(result.processedFilters).toBe(filters)
  })

  it("merges past a rule with no value joined by OR, and keeps it in place", () => {
    const filters: ExtendedColumnFilter<Row>[] = [
      eq("brand", "apple", JOIN_OPERATORS.AND),
      {
        id: "category",
        value: "",
        variant: FILTER_VARIANTS.TEXT,
        operator: FILTER_OPERATORS.ILIKE,
        filterId: "category-empty",
        joinOperator: JOIN_OPERATORS.OR,
      },
      eq("brand", "samsung", JOIN_OPERATORS.OR),
    ]

    const result = processFiltersForLogic(filters)

    expect(result.shouldUseGlobalFilter).toBe(false)
    expect(result.processedFilters).toHaveLength(2)
    expect(result.processedFilters[0]).toMatchObject({
      operator: FILTER_OPERATORS.IN,
      value: ["apple", "samsung"],
    })
    expect(result.processedFilters[1]?.filterId).toBe("category-empty")
  })

  it("does not merge when a rule with no value is ANDed after the run", () => {
    // apple OR (samsung AND category ~ <blank>): filling the blank must not
    // make it apply to apple too.
    const filters: ExtendedColumnFilter<Row>[] = [
      eq("brand", "apple", JOIN_OPERATORS.AND),
      eq("brand", "samsung", JOIN_OPERATORS.OR),
      {
        id: "category",
        value: "",
        variant: FILTER_VARIANTS.TEXT,
        operator: FILTER_OPERATORS.ILIKE,
        filterId: "category-empty",
        joinOperator: JOIN_OPERATORS.AND,
      },
    ]

    expect(processFiltersForLogic(filters).processedFilters).toBe(filters)
  })

  it("an empty row joined by OR does not match every row", () => {
    // Controlled examples hand the table their rows as they are, empty ones too.
    const filters = [
      eq("brand", "apple", JOIN_OPERATORS.AND),
      eq("category", "phones", JOIN_OPERATORS.AND),
      eq("category", "", JOIN_OPERATORS.OR),
    ]

    const result = processFiltersForLogic(filters)

    expect(
      matching(result, [
        { brand: "apple", category: "phones" },
        { brand: "samsung", category: "phones" },
      ]),
    ).toEqual([{ brand: "apple", category: "phones" }])
  })

  it("round-trips to a faceted dropdown showing both values selected", () => {
    // Reproduces the reported bug end-to-end: menu OR pair -> handler write ->
    // faceted `selectedValues` derivation (from table-faceted-filter.tsx).
    const menuFilters = [
      eq("brand", "samsung", JOIN_OPERATORS.AND),
      eq("brand", "adidas", JOIN_OPERATORS.OR),
    ]

    const result = processFiltersForLogic(menuFilters)

    // Example handlers write the result into columnFilters when it stays local.
    expect(result.shouldUseGlobalFilter).toBe(false)
    const columnFilters = result.processedFilters.map(f => ({
      id: f.id,
      value: f,
    }))
    const brandFilterValue = columnFilters.find(cf => cf.id === "brand")?.value

    // Faceted dropdown `selectedValues` derivation for an ExtendedColumnFilter.
    const selected =
      brandFilterValue &&
      typeof brandFilterValue === "object" &&
      "value" in brandFilterValue
        ? new Set(
            Array.isArray(brandFilterValue.value)
              ? brandFilterValue.value
              : [String(brandFilterValue.value)],
          )
        : new Set<string>()

    expect([...selected]).toEqual(["samsung", "adidas"])
  })

  it("leaves a single filter untouched", () => {
    const filters = [eq("brand", "samsung", JOIN_OPERATORS.AND)]

    const result = processFiltersForLogic(filters)

    expect(result.shouldUseGlobalFilter).toBe(false)
    expect(result.processedFilters).toHaveLength(1)
    expect(result.processedFilters[0].operator).toBe(FILTER_OPERATORS.EQ)
  })

  it("excludes a pending empty row from the merge and keeps it as-is", () => {
    // User has "Brand is Samsung", "Brand is Adidas" and just added a third
    // brand row whose value is still empty.
    const filters = [
      eq("brand", "samsung", JOIN_OPERATORS.AND),
      eq("brand", "adidas", JOIN_OPERATORS.OR),
      eq("brand", "", JOIN_OPERATORS.OR),
    ]

    const result = processFiltersForLogic(filters)

    // The pending row must not leak "" into the IN values, must not vanish,
    // and must not push the whole set back into globalFilter (which would
    // blank the faceted dropdown mid-edit).
    expect(result.shouldUseGlobalFilter).toBe(false)
    expect(result.processedFilters).toHaveLength(2)
    expect(result.processedFilters[0].operator).toBe(FILTER_OPERATORS.IN)
    expect(result.processedFilters[0].value).toEqual(["samsung", "adidas"])
    expect(result.processedFilters[1].value).toBe("")
    expect(result.processedFilters[1].operator).toBe(FILTER_OPERATORS.EQ)
  })

  it("does not merge when only one same-column row has a value yet", () => {
    const filters = [
      eq("brand", "samsung", JOIN_OPERATORS.AND),
      eq("brand", "", JOIN_OPERATORS.AND),
    ]

    const result = processFiltersForLogic(filters)

    expect(result.shouldUseGlobalFilter).toBe(false)
    expect(result.processedFilters).toHaveLength(2)
    expect(result.processedFilters[0].operator).toBe(FILTER_OPERATORS.EQ)
    expect(result.processedFilters[0].value).toBe("samsung")
  })
})

describe("expandMergedEqualityFilters — menu display rows", () => {
  it("expands a merged IN entry into one 'is' row per value, OR-joined", () => {
    const collapsed = processFiltersForLogic([
      eq("brand", "samsung", JOIN_OPERATORS.AND),
      eq("brand", "adidas", JOIN_OPERATORS.OR),
    ]).processedFilters

    const rows = expandMergedEqualityFilters(collapsed)

    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({
      id: "brand",
      value: "samsung",
      operator: FILTER_OPERATORS.EQ,
      variant: FILTER_VARIANTS.SELECT,
      joinOperator: JOIN_OPERATORS.AND, // first row inherits the group's join
    })
    expect(rows[1]).toMatchObject({
      id: "brand",
      value: "adidas",
      operator: FILTER_OPERATORS.EQ,
      variant: FILTER_VARIANTS.SELECT,
      joinOperator: JOIN_OPERATORS.OR,
    })
    // Stable identities across derive cycles (no remount churn)
    expect(rows[0].filterId).toBe("brand-samsung~in~brand~samsung")
    expect(rows[1].filterId).toBe("brand-samsung~in~brand~adidas")
  })

  it("gives the same value in two split 'is any of' rows different ids", () => {
    const filters: ExtendedColumnFilter<Row>[] = [
      { ...inFilter("brand", ["apple", "samsung"], JOIN_OPERATORS.AND) },
      eq("category", "phones", JOIN_OPERATORS.OR),
      {
        ...inFilter("brand", ["apple", "sony"], JOIN_OPERATORS.OR),
        filterId: "brand-in-2",
      },
    ]

    const ids = expandMergedEqualityFilters(filters).map(f => f.filterId)

    expect(ids).toHaveLength(5)
    expect(new Set(ids).size).toBe(5)
  })

  it("gives rows on different columns with the same parent and value different ids", () => {
    // The apple row's column was changed to category (it keeps its id), then
    // samsung was picked: both rows now split from the same parent id.
    const filters: ExtendedColumnFilter<Row>[] = [
      {
        ...inFilter("brand", ["samsung"], JOIN_OPERATORS.AND),
        filterId: "brand-in~in~brand~apple",
      },
      {
        ...inFilter("category", ["samsung"], JOIN_OPERATORS.OR),
        filterId: "brand-in~in~brand~apple",
      },
    ]

    const ids = expandMergedEqualityFilters(filters).map(f => f.filterId)

    expect(ids).toHaveLength(2)
    expect(new Set(ids).size).toBe(2)
  })

  it("keeps split row ids across expand → collapse → expand", () => {
    const first = expandMergedEqualityFilters([
      inFilter("brand", ["samsung", "adidas"], JOIN_OPERATORS.AND),
    ])
    const again = expandMergedEqualityFilters(
      processFiltersForLogic(first).processedFilters,
    )

    expect(again.map(f => f.filterId)).toEqual(first.map(f => f.filterId))
  })

  it("round-trips: expand → collapse reproduces the same IN entry", () => {
    const collapsed = processFiltersForLogic([
      eq("brand", "samsung", JOIN_OPERATORS.AND),
      eq("brand", "adidas", JOIN_OPERATORS.OR),
    ]).processedFilters

    const recollapsed = processFiltersForLogic(
      expandMergedEqualityFilters(collapsed),
    ).processedFilters

    expect(recollapsed).toHaveLength(1)
    expect(recollapsed[0].operator).toBe(FILTER_OPERATORS.IN)
    expect(recollapsed[0].value).toEqual(["samsung", "adidas"])
    expect(recollapsed[0].id).toBe("brand")
  })

  it("returns the same array reference when nothing is expandable", () => {
    const filters = [
      eq("brand", "samsung", JOIN_OPERATORS.AND),
      eq("category", "electronics", JOIN_OPERATORS.AND),
    ]

    expect(expandMergedEqualityFilters(filters)).toBe(filters)
  })

  it("leaves NOT_IN and non-array values untouched", () => {
    const filters: ExtendedColumnFilter<Row>[] = [
      {
        id: "brand",
        value: ["samsung", "adidas"],
        variant: FILTER_VARIANTS.MULTI_SELECT,
        operator: FILTER_OPERATORS.NOT_IN,
        filterId: "brand-not-in",
        joinOperator: JOIN_OPERATORS.AND,
      },
      eq("category", "electronics", JOIN_OPERATORS.AND),
    ]

    const rows = expandMergedEqualityFilters(filters)

    expect(rows).toHaveLength(2)
    expect(rows[0].operator).toBe(FILTER_OPERATORS.NOT_IN)
  })

  it("keeps an 'is any of' row next to an AND as one row", () => {
    // Split, it would read "electronics AND samsung OR adidas".
    const filters: ExtendedColumnFilter<Row>[] = [
      eq("category", "electronics", JOIN_OPERATORS.AND),
      inFilter("brand", ["samsung", "adidas"], JOIN_OPERATORS.AND),
    ]

    expect(expandMergedEqualityFilters(filters)).toBe(filters)
  })

  it("keeps an 'is any of' row as one row when a row waiting for a value is ANDed to it", () => {
    // Once that row gets a value it must apply to both brands.
    const filters: ExtendedColumnFilter<Row>[] = [
      inFilter("brand", ["samsung", "adidas"], JOIN_OPERATORS.AND),
      eq("category", "", JOIN_OPERATORS.AND),
    ]

    expect(expandMergedEqualityFilters(filters)).toBe(filters)
  })

  it("splits an 'is any of' row between OR neighbours in place", () => {
    const filters: ExtendedColumnFilter<Row>[] = [
      eq("category", "electronics", JOIN_OPERATORS.AND),
      inFilter("brand", ["samsung", "adidas"], JOIN_OPERATORS.OR),
    ]

    const rows = expandMergedEqualityFilters(filters)

    expect(rows.map(r => [r.id, r.value, r.joinOperator])).toEqual([
      ["category", "electronics", JOIN_OPERATORS.AND],
      ["brand", "samsung", JOIN_OPERATORS.OR],
      ["brand", "adidas", JOIN_OPERATORS.OR],
    ])
  })
})

describe("PR #431 review", () => {
  type Fn = (
    row: never,
    id: string,
    value: unknown,
    meta: () => void,
  ) => boolean
  const cell = (fn: unknown, value: unknown, filterValue: unknown) =>
    (fn as Fn)({ getValue: () => value } as never, "c", filterValue, () => {})

  it("keeps date 'is' rows out of the IN merge (they compare whole days)", () => {
    const day = (d: number) => String(new Date(2026, 6, d).getTime())
    const date = (value: string, joinOperator: "and" | "or") =>
      ({
        id: "brand",
        value,
        variant: FILTER_VARIANTS.DATE,
        operator: FILTER_OPERATORS.EQ,
        filterId: `d-${value}`,
        joinOperator,
      }) as ExtendedColumnFilter<Row>
    const filters = [date(day(10), "and"), date(day(11), "or")]

    expect(processFiltersForLogic(filters).processedFilters).toBe(filters)
  })

  it("does not merge while a rule with no value is ANDed to the run", () => {
    // (apple AND category ~ <blank>) OR samsung: once the blank gets a value
    // it must still apply to apple only.
    const filters: ExtendedColumnFilter<Row>[] = [
      eq("brand", "apple", JOIN_OPERATORS.AND),
      {
        id: "category",
        value: "",
        variant: FILTER_VARIANTS.TEXT,
        operator: FILTER_OPERATORS.ILIKE,
        filterId: "category-blank",
        joinOperator: JOIN_OPERATORS.AND,
      },
      eq("brand", "samsung", JOIN_OPERATORS.OR),
    ]

    expect(processFiltersForLogic(filters).processedFilters).toBe(filters)
  })

  it("keeps an 'is any of' row whole when a later blank rule is ANDed past another blank", () => {
    // apple|samsung OR <blank> AND <blank>: filling only the last blank
    // ANDs it to the "is any of" row, so splitting it would change that.
    const blank = (filterId: string, joinOperator: "and" | "or") =>
      ({
        id: "brand",
        value: "",
        variant: FILTER_VARIANTS.SELECT,
        operator: FILTER_OPERATORS.EQ,
        filterId,
        joinOperator,
      }) as ExtendedColumnFilter<Row>
    const filters = [
      inFilter("brand", ["apple", "samsung"], JOIN_OPERATORS.AND),
      blank("b1", JOIN_OPERATORS.OR),
      blank("b2", JOIN_OPERATORS.AND),
    ]

    expect(expandMergedEqualityFilters(filters)).toBe(filters)
  })

  it("a cleared single-select rule filters nothing", () => {
    const cleared = {
      id: "c",
      operator: "eq",
      variant: "select",
      value: undefined,
    }
    expect(cell(extendedFilter, "apple", cleared)).toBe(true)
  })

  it("range filters ignore a rule with no value", () => {
    const draft = {
      id: "c",
      operator: "between",
      variant: "number",
      value: ["10", ""],
    }
    expect(cell(numberRangeFilter, 50, draft)).toBe(true)
    const day = { id: "c", operator: "eq", variant: "date", value: "" }
    expect(cell(dateRangeFilter, new Date(2026, 6, 10), day)).toBe(true)
  })

  it("leaves an 'is any of' row whose value is not a list alone", () => {
    const filters = [
      { ...inFilter("brand", [], JOIN_OPERATORS.AND), value: "apple" },
    ] as ExtendedColumnFilter<Row>[]

    expect(expandMergedEqualityFilters(filters)).toBe(filters)
  })

  it("'is any of' compares values like 'is' (a number cell matches '01')", () => {
    const rule = (operator: string, value: string | string[]) => ({
      id: "c",
      operator,
      variant: "select",
      value,
    })
    expect(cell(extendedFilter, 1, rule("eq", "01"))).toBe(true)
    expect(cell(extendedFilter, 1, rule("in", ["01", "2"]))).toBe(true)
    expect(cell(extendedFilter, 1, rule("not.in", ["01", "2"]))).toBe(false)
    // Strings still compare case-insensitively.
    expect(cell(extendedFilter, "Apple", rule("in", ["apple"]))).toBe(true)

    // code is not "01" OR code is "01" OR code is "2": the last two merge
    // into one IN, which must still keep code = 1.
    const code = (operator: string, value: string, joinOperator: string) =>
      ({
        id: "brand",
        operator,
        value,
        variant: FILTER_VARIANTS.SELECT,
        filterId: `${operator}-${value}`,
        joinOperator,
      }) as ExtendedColumnFilter<Row>
    const result = processFiltersForLogic([
      code("neq", "01", "and"),
      code("eq", "01", "or"),
      code("eq", "2", "or"),
    ])
    expect(result.processedFilters).toHaveLength(2)
    const value = {
      filters: result.processedFilters,
      joinOperator: result.joinOperator,
    }
    expect(cell(globalFilter, 1, value)).toBe(true)
  })

  it("checks a global filter's rules once per filter value, not once per row", () => {
    const value = {
      joinOperator: JOIN_OPERATORS.MIXED,
      filters: [
        eq("brand", "apple", JOIN_OPERATORS.AND),
        eq("category", "", JOIN_OPERATORS.AND),
        eq("brand", "samsung", JOIN_OPERATORS.OR),
      ],
    }
    const filterCalls = vi.spyOn(Array.prototype, "filter")
    for (let i = 0; i < 1000; i++) {
      // A new row object each time, as TanStack passes.
      const row = { getValue: () => (i % 2 ? "apple" : "lg") } as never
      ;(globalFilter as Fn)(row, "brand", value, () => {})
    }
    const calls = filterCalls.mock.calls.length
    filterCalls.mockRestore()
    expect(calls).toBeLessThan(5)
  })
})

describe("getCompatibleFilterValueForOperator", () => {
  it("clears array values when switching to scalar operators", () => {
    expect(
      getCompatibleFilterValueForOperator(FILTER_OPERATORS.EQ, ["10", "50"]),
    ).toBe("")
  })

  it("keeps a typed value when switching 'is' to 'is any of'", () => {
    expect(
      getCompatibleFilterValueForOperator(FILTER_OPERATORS.IN, "Alice"),
    ).toEqual(["Alice"])
    expect(
      getCompatibleFilterValueForOperator(FILTER_OPERATORS.NOT_IN, "Alice"),
    ).toEqual(["Alice"])
    expect(getCompatibleFilterValueForOperator(FILTER_OPERATORS.IN, "")).toBe(
      "",
    )
  })

  it("keeps a single picked value when switching 'is any of' to 'is'", () => {
    expect(
      getCompatibleFilterValueForOperator(FILTER_OPERATORS.EQ, ["Alice"]),
    ).toBe("Alice")
    expect(getCompatibleFilterValueForOperator(FILTER_OPERATORS.EQ, [])).toBe(
      "",
    )
  })

  it("clears scalar values when switching to array operators", () => {
    expect(
      getCompatibleFilterValueForOperator(FILTER_OPERATORS.BETWEEN, "10"),
    ).toBe("")
  })

  it("always clears values for empty and not-empty operators", () => {
    expect(
      getCompatibleFilterValueForOperator(FILTER_OPERATORS.EMPTY, ["10", "50"]),
    ).toBe("")
    expect(
      getCompatibleFilterValueForOperator(FILTER_OPERATORS.NOT_EMPTY, "10"),
    ).toBe("")
  })
})
