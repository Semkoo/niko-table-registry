import { describe, expect, it } from "vitest"
import {
  applyFilterPromptAnswer,
  createFilterPromptRequest,
  diffFilters,
  type FilterPromptColumn,
} from "@/components/niko-table/lib/filter-prompt"
import type { ExtendedColumnFilter } from "@/components/niko-table/types"

interface Product {
  name: string
  brand: string
  tags: string[]
  price: number
  inStock: boolean
  released: Date
}
type Filters = ExtendedColumnFilter<Product>[]

const columns: FilterPromptColumn[] = [
  { id: "name", label: "Product Name", variant: "text" },
  {
    id: "brand",
    label: "Brand",
    variant: "select",
    options: [
      { label: "Nike", value: "nike" },
      { label: "Samsung", value: "samsung" },
      { label: "Home & Garden", value: "home-garden" },
      { label: "Black or White", value: "bw" },
      { label: "A|B", value: "ab" },
      { label: "Any", value: "any" },
    ],
  },
  {
    id: "tags",
    label: "Tags",
    variant: "multiSelect",
    options: [
      { label: "New", value: "new" },
      { label: "Sale", value: "sale" },
    ],
  },
  { id: "price", label: "Price", variant: "number", unit: "$" },
  { id: "inStock", label: "In Stock", variant: "boolean" },
  { id: "released", label: "Released", variant: "date" },
]
const today = new Date(2026, 11, 22, 15)
const apply = (answer: string, filters: Filters = []) =>
  applyFilterPromptAnswer<Product>({ answer, columns, filters, today })
/** Rows as text, dates as local days. */
const rows = (filters: Filters) =>
  filters.map((f, i) => {
    const show = (v: string) =>
      f.variant === "date" ? new Date(Number(v)).toLocaleDateString("sv") : v
    const value = Array.isArray(f.value)
      ? f.value.map(show).join("|")
      : show(f.value)
    const join = i === 0 ? "" : `${f.joinOperator} `
    return `${join}${f.id} ${f.operator} ${f.operator.includes("empty") ? "" : value}`.trim()
  })
const read = (answer: string, on: Filters = []) =>
  rows(apply(answer, on).filters)

describe("reading a model's answer", () => {
  it.each([
    ["brand in Nike", ["brand eq nike"]],
    ["<think>\n\n</think>\n\nbrand in Nike", ["brand eq nike"]],
    ["brand in Nike | Samsung", ["brand in nike|samsung"]],
    ["brand in Nike, Samsung", ["brand in nike|samsung"]],
    ["brand in Nike or Samsung", ["brand eq nike", "or brand eq samsung"]],
    ["brand in Nike | brand in Samsung", ["brand in nike|samsung"]],
    ["brand = samsng", ["brand eq samsung"]],
    // Not one misspelled "Samsung".
    ["brand in Samsung | BW", ["brand in samsung|bw"]],
    ["brand in Samsung, BW", ["brand in samsung|bw"]],
    ["brand in home and garden", ["brand eq home-garden"]],
    ['brand in "Black or White" | Nike', ["brand in bw|nike"]],
    ['brand in "A|B" | Nike', ["brand in ab|nike"]],
    ["brand not in Nike", ["brand neq nike"]],
    ["tags in New", ["tags in new"]],
    ["price < $1,200", ["price lt 1200"]],
    ["price >= 80k", ["price gte 80000"]],
    ["price >= 80k USD", ["price gte 80000"]],
    ["price < 1.5 million", ["price lt 1500000"]],
    ["price < 10 kg", ["price lt 10"]],
    ["price < 50%", ["price lt 50"]],
    ["price between 50 and 10", ["price between 10|50"]],
    ["inStock = no", ["inStock eq false"]],
    ["Product Name contains anna", ["name ilike anna"]],
    ["name is empty", ["name empty"]],
    ["name contains anna or bob", ["name ilike anna", "or name ilike bob"]],
    [
      'name contains anna or "a = b"',
      ["name ilike anna", "or name ilike a = b"],
    ],
    [
      "name contains anna or 'a = b'",
      ["name ilike anna", "or name ilike a = b"],
    ],
    ["name contains 'red or blue'", ["name ilike red or blue"]],
    ["brand in 'Black or White' | Nike", ["brand in bw|nike"]],
    // Apostrophes are not quotes.
    [
      "name contains men's or boys' or women's",
      ["name ilike men's", "or name ilike boys'", "or name ilike women's"],
    ],
    ["name contains 'tis or 'twas", ["name ilike 'tis", "or name ilike 'twas"]],
    ["name contains 'men's red or blue'", ["name ilike men's red or blue"]],
    ["brand in Any", ["brand eq any"]],
    ["- brand in Nike\n- price < 5", ["brand eq nike", "and price lt 5"]],
    ["```\nprice < 5\n```", ["price lt 5"]],
  ])("%s", (answer, expected) => expect(read(answer)).toEqual(expected))

  it.each([
    ["released = last month", ["released between 2026-11-01|2026-11-30"]],
    ["released = this week", ["released between 2026-12-21|2026-12-27"]],
    ["released = 2024", ["released between 2024-01-01|2024-12-31"]],
    ["released > 2025-03", ["released gt 2025-03-31"]],
    ["released <= 2025-03", ["released lte 2025-03-31"]],
    ["released < 2025", ["released lt 2025-01-01"]],
    ["released >= 30 days ago", ["released gte 2026-11-22"]],
    // A bare month is the last one that has begun.
    ["released = november", ["released between 2026-11-01|2026-11-30"]],
    ["released = Dec", ["released between 2026-12-01|2026-12-31"]],
    ["released = feb 2025", ["released between 2025-02-01|2025-02-28"]],
    ["released = yesterday", ["released eq 2026-12-21"]],
  ])("date: %s", (answer, expected) => expect(read(answer)).toEqual(expected))

  it.each([
    "none",
    "",
    "Sure! Here are the filters",
    "color in Red",
    "price < 100 | color = red",
    "name contains anna or color = red",
    "name contains anna | color is red",
    `price < 100 ${"a".repeat(20_000)}:`,
    "price < 100\nname is empty garbage",
    "brand in Puma",
    "brand in Nike | Puma",
    "brand > Nike",
    "price contains 5",
    "price < cheap",
    "released = 2024-02-31",
    "released = soon",
    "inStock = maybe",
    "inStock is empty",
    "brand in Nike\nprice < cheap",
  ])("rejects all of %j", answer => {
    const on = apply("price > 1").filters
    const result = apply(answer, on)
    expect(result.status).toBe("not-understood")
    expect(result.filters).toBe(on)
  })
})

it("reads a long answer full of open quotes at once", () => {
  const start = performance.now()
  apply("name contains " + "'a ".repeat(3_000))
  expect(performance.now() - start).toBeLessThan(200)
  expect(apply("name contains " + "'a ".repeat(30_000)).status).toBe(
    "not-understood",
  )
})

describe("AND and OR", () => {
  it("writes (A or B) and C out, since rows have no brackets", () => {
    expect(read("brand in Nike or price < 20\ninStock = yes")).toEqual([
      "brand eq nike",
      "and inStock eq true",
      "or price lt 20",
      "and inStock eq true",
    ])
  })

  it("gives the same filters back when the model copies its lines", () => {
    const on = apply("brand in Nike\nprice < 9 or inStock = yes").filters
    const { messages } = createFilterPromptRequest({
      prompt: "x",
      columns,
      filters: on,
      today,
    })
    const lines = messages
      .at(-1)!
      .content.replace(/^Filters:\n|\nRequest:.*$/g, "")
    expect(apply(lines, on).status).toBe("unchanged")
  })

  it("refuses an answer that would become too many rows", () => {
    const line = (n: number) =>
      `price = ${n} or price = ${n + 1} or price = ${n + 2}`
    expect(apply([1, 11, 21, 31].map(line).join("\n")).status).toBe(
      "not-understood",
    )
  })
})

describe("filters that are already on", () => {
  const on = apply("brand in Nike\nprice < 100").filters
  it("keeps the ids of the ones the model copied", () => {
    const next = apply("brand in Nike\nprice < 200", on).filters
    expect(next[0]!.filterId).toBe(on[0]!.filterId)
    expect(new Set(next.map(f => f.filterId)).size).toBe(2)
  })
  it("clears, and says so when there was nothing to clear", () => {
    expect(apply("clear", on)).toEqual({ status: "applied", filters: [] })
    expect(apply("clear").status).toBe("unchanged")
  })
  it("keeps rows the user has not finished", () => {
    const open = { ...on[1]!, filterId: "open", value: "" }
    expect(apply("brand in Samsung", [...on, open]).filters.at(-1)).toBe(open)
  })
  it("never gives a new filter the id of an unfinished one", () => {
    const open = { ...apply("price < 100").filters[0]!, value: "" }
    const { filters } = apply("price < 100", [open])
    expect(filters).toHaveLength(2)
    expect(new Set(filters.map(f => f.filterId)).size).toBe(2)
  })
})

describe("changing only what the answer names", () => {
  it.each([
    // on, answer, result
    [
      "brand in Nike\nprice < 100",
      "inStock = yes",
      "brand in Nike\nprice < 100\ninStock = yes",
    ],
    [
      "brand in Nike\nprice < 100",
      "brand in Nike | Samsung",
      "brand in Nike | Samsung\nprice < 100",
    ],
    ["brand in Nike\nprice < 100", "price any", "brand in Nike"],
    [
      "brand in Nike\nprice < 100",
      "In Stock any\nprice = any",
      "brand in Nike",
    ],
    ["brand in Nike\nprice < 100", "clear\ninStock = yes", "inStock = yes"],
    // A range grows its other end; an end that cannot fit replaces it.
    ["price > 200", "price < 800", "price > 200\nprice < 800"],
    ["price > 200\nprice < 800", "price < 500", "price > 200\nprice < 500"],
    ["price < 100", "price > 500", "price > 500"],
    ["price > 200", "price > 300", "price > 300"],
    // One side of an "or".
    [
      "brand in Nike or price < 20",
      "price < 50",
      "brand in Nike or price < 50",
    ],
    [
      "brand in Nike or price < 20\ninStock = yes",
      "price any",
      "brand in Nike\ninStock = yes",
    ],
    [
      "brand in Nike",
      "brand in Nike or price < 20",
      "brand in Nike or price < 20",
    ],
  ])("%j, then %j", (on, answer, result) => {
    const { filters } = apply(answer, apply(on).filters)
    expect(rows(filters)).toEqual(read(result))
  })

  it("removes a filter with 'any' when a choice is called Any too", () => {
    const on = apply("brand in Nike\nprice < 100").filters
    expect(read("brand any", on)).toEqual(["price lt 100"])
    expect(read("brand in Any", on)).toEqual([
      "brand eq any",
      "and price lt 100",
    ])
  })

  it("lets a new OR of two columns take the old one's place", () => {
    const on = apply("brand in Nike or price < 20").filters
    expect(read("brand in Nike or inStock = yes", on)).toEqual([
      "brand eq nike",
      "or inStock eq true",
    ])
  })

  it("clears when the old lines follow the word", () => {
    const on = apply("brand in Nike\nprice < 100").filters
    expect(apply("clear\nbrand in Nike\nprice < 100", on).filters).toEqual([])
  })

  it("takes the last filter off, but not one that is not there", () => {
    const on = apply("price < 100").filters
    expect(apply("price any", on)).toEqual({ status: "applied", filters: [] })
    expect(apply("brand any", on).status).toBe("not-understood")
  })
})

describe("follow-ups that reuse a filter", () => {
  it("reads a bare choice after a filter that is already on", () => {
    const on = apply("brand in Nike").filters
    expect(read("brand in Nike or Samsung", on)).toEqual([
      "brand eq nike",
      "or brand eq samsung",
    ])
  })

  it("does not read an unknown condition as a value of a filter that is on", () => {
    const on = apply("name contains anna").filters
    expect(apply("name contains anna or color = red", on).status).toBe(
      "not-understood",
    )
  })

  it("changes one side of an OR in every group it was written out to", () => {
    const on = apply(
      "brand in Nike or price < 20\nbrand in Nike or inStock = yes",
    )
    expect(read("brand in Samsung", on.filters)).toEqual([
      "price lt 20",
      "and inStock eq true",
      "or brand eq samsung",
    ])
  })

  it("keeps the part of the old filters named after clear", () => {
    const on = apply("brand in Nike\nprice < 100").filters
    expect(read("clear\nbrand in Nike", on)).toEqual(["brand eq nike"])
  })

  it("sees that only the grouping changed", () => {
    const [nike, cheap, stock] = apply(
      "brand in Nike\nprice < 20\ninStock = yes",
    ).filters
    const on: Filters = [nike!, cheap!, { ...stock!, joinOperator: "or" }]
    const answer = "brand in Nike or price < 20\nbrand in Nike or inStock = yes"
    const next = apply(answer, on)
    expect(next.status).toBe("applied")
    expect(rows(next.filters)).toEqual([
      "brand eq nike",
      "or price lt 20",
      "and inStock eq true",
    ])
    expect(apply(answer, next.filters).status).toBe("unchanged")
  })
})

describe("answers of a model that rambles", () => {
  it("reads thousands of spaces and repeats at once", () => {
    const start = performance.now()
    const gap = " ".repeat(4900)
    expect(read(`name contains a${gap}b`)).toEqual([`name ilike a${gap}b`])
    expect(read(`price between 1${gap}and${gap}5`)).toEqual([
      "price between 1|5",
    ])
    expect(read(`brand in Nike${gap}or${gap}price < 5`)).toEqual([
      "brand eq nike",
      "or price lt 5",
    ])
    expect(apply(`brand${gap}any`).status).toBe("not-understood")
    expect(apply(`brand in x${" ".repeat(9900)}y`).status).toBe(
      "not-understood",
    )
    expect(apply("<think>".repeat(60_000)).status).toBe("not-understood")
    expect(read(`brand in ${"nIke | ".repeat(1400)}nike`)).toEqual([
      "brand eq nike",
    ])
    // It took minutes.
    expect(performance.now() - start).toBeLessThan(2000)
  })

  it("keeps a value as it is written", () => {
    const value = `a${" ".repeat(20)}b`
    expect(read(`name contains "${value}"`)).toEqual([`name ilike ${value}`])
    expect(read(`name contains "<think>"`)).toEqual(["name ilike <think>"])
    expect(read(`<think>hm</think>name contains "<think>"`)).toEqual([
      "name ilike <think>",
    ])
  })
})

describe("diffFilters", () => {
  it("names what came and went, once each", () => {
    const before = apply("brand in Nike\nprice < 100").filters
    const after = apply(
      "price < 100\nbrand in Samsung or inStock = true",
      before,
    ).filters
    const { added, removed } = diffFilters(before, after)
    expect(added.map(f => f.id)).toEqual(["brand", "inStock"])
    expect(removed.map(f => f.id)).toEqual(["brand"])
  })
})
