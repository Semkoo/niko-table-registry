/**
 * The server examples' mock backends must return the rows the table itself
 * would match: rules read like SQL (AND before OR), and every operator the
 * filter menu sends is handled. The filters arrive through the URL (nuqs).
 */
import { act, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import DrizzleNuqsTableExample from "@/registry/bases/base/examples/niko-table/drizzle-nuqs-state"
import ServerSideNuqsTableExample from "@/registry/bases/base/examples/niko-table/server-side-nuqs-state"

const rule = (
  id: string,
  operator: string,
  value: string | string[],
  joinOperator: "and" | "or",
  variant = "select",
) => ({ id, operator, value, variant, joinOperator })

async function renderAt(Example: React.ComponentType, params: object) {
  const query = Object.entries(params)
    .map(
      ([key, value]) =>
        `${key}=${encodeURIComponent(typeof value === "string" ? value : JSON.stringify(value))}`,
    )
    .join("&")
  window.history.replaceState(null, "", `/?${query}`)
  await act(async () => {
    render(<Example />)
  })
}
const findTotal = (total: number) =>
  screen.findByText(`1-10 of ${total} items`, {}, { timeout: 4000 })

afterEach(() => window.history.replaceState(null, "", "/"))

describe.each([
  // Products in the mock: 2,000 and 500. The mixed rules match 1,318 and 299;
  // ORing all three rules, as before, matched 1,642 and 367.
  // apple OR sports: 535 and 135; every product: 2,000 and 500.
  // "pro" in those: iPhone 15 Pro and MacBook Pro 16, 267 and 67. "pro" alone
  // also finds Programming Book: 400 and 100.
  ["server-side-nuqs-state", ServerSideNuqsTableExample, 1318, 535, 2000, 267],
  ["drizzle-nuqs-state", DrizzleNuqsTableExample, 299, 135, 500, 67],
])("%s mock backend", (_, Example, mixed, appleOrSports, all, proToo) => {
  it("applies the search and the OR rules of one URL together", async () => {
    await renderAt(Example, {
      search: "pro",
      global: {
        joinOperator: "mixed",
        filters: [
          rule("brand", "eq", "apple", "and"),
          rule("category", "eq", "sports", "or"),
        ],
      },
    })
    expect(await findTotal(proToo)).toBeTruthy()
    expect(screen.getByDisplayValue("pro")).toBeTruthy()
  }, 10_000)

  it("ignores a search of only spaces next to OR rules", async () => {
    await renderAt(Example, {
      search: "   ",
      global: {
        joinOperator: "mixed",
        filters: [
          rule("brand", "eq", "apple", "and"),
          rule("category", "eq", "sports", "or"),
        ],
      },
    })
    expect(await findTotal(appleOrSports)).toBeTruthy()
  }, 10_000)

  it("keeps a top-level OR payload whose rules carry no join", async () => {
    const { joinOperator: _a, ...apple } = rule("brand", "eq", "apple", "or")
    const { joinOperator: _b, ...sports } = rule(
      "category",
      "eq",
      "sports",
      "or",
    )
    await renderAt(Example, {
      global: { joinOperator: "or", filters: [apple, sports] },
    })
    expect(await findTotal(appleOrSports)).toBeTruthy()
  }, 10_000)

  it("answers a date 'is not empty' rule saved with an empty list", async () => {
    await renderAt(Example, {
      global: {
        joinOperator: "mixed",
        filters: [
          rule("releaseDate", "not.empty", [], "and", "date"),
          rule("brand", "eq", "nike", "or"),
        ],
      },
    })
    expect(await findTotal(all)).toBeTruthy()
  }, 10_000)

  it("reads electronics AND price > 1000 OR nike as (A AND B) OR C", async () => {
    await renderAt(Example, {
      global: {
        joinOperator: "mixed",
        filters: [
          rule("category", "eq", "electronics", "and"),
          rule("price", "gt", "1000", "and", "number"),
          rule("brand", "eq", "nike", "or"),
        ],
      },
    })
    expect(await findTotal(mixed)).toBeTruthy()
  }, 10_000)

  it("ignores a rule with no value, even joined by OR", async () => {
    await renderAt(Example, {
      global: {
        joinOperator: "mixed",
        filters: [
          rule("category", "eq", "electronics", "and"),
          rule("price", "gt", "1000", "and", "number"),
          rule("brand", "eq", "", "or"),
          rule("brand", "eq", "nike", "or"),
        ],
      },
    })
    expect(await findTotal(mixed)).toBeTruthy()
  }, 10_000)

  it("handles the menu's is between", async () => {
    // 14 Nike products cost 100 to 200 (before, every Nike product matched).
    await renderAt(Example, {
      filters: [
        {
          id: "price",
          value: rule("price", "between", ["100", "200"], "and", "number"),
        },
        { id: "brand", value: rule("brand", "eq", "nike", "and") },
      ],
    })
    expect(await findTotal(14)).toBeTruthy()
  }, 10_000)
})

it("drizzle-nuqs-state leaves out filters Postgres would refuse", async () => {
  await renderAt(DrizzleNuqsTableExample, {
    filters: [
      { id: "constructor", value: "x" },
      { id: "price", value: { id: "price", operator: "gt", value: "abc" } },
    ],
  })
  expect(
    await screen.findByText("iPhone 15 Pro", {}, { timeout: 4000 }),
  ).toBeTruthy()
}, 10_000)

describe("drizzle-nuqs-state date filters", () => {
  // The browser sends its time zone; the server finds the user's calendar
  // days in it. Tokyo has no DST and is unlikely to be the test machine's
  // zone. The mock data is built in the browser, so in Tokyo too.
  const zone = process.env.TZ
  let DrizzleNuqsTableExample: React.ComponentType
  beforeEach(async () => {
    process.env.TZ = "Asia/Tokyo"
    vi.resetModules()
    DrizzleNuqsTableExample = (
      await import("@/registry/bases/base/examples/niko-table/drizzle-nuqs-state")
    ).default
  })
  afterEach(() => {
    if (zone === undefined) delete process.env.TZ
    else process.env.TZ = zone
  })

  // "iPhone 15 Pro" was released at noon on 2026-07-10 (03:00Z);
  // "iPhone 15 Pro (2)" one day earlier.
  const findIphone = () =>
    screen.findByText("iPhone 15 Pro", {}, { timeout: 4000 })

  it("matches a bare timestamp's whole calendar day, from midnight", async () => {
    // 2026-07-10 22:00 in Tokyo.
    const value = Date.UTC(2026, 6, 10, 13)
    await renderAt(DrizzleNuqsTableExample, {
      filters: [{ id: "releaseDate", value }],
    })
    expect(await findIphone()).toBeTruthy()
  }, 10_000)

  it("reads a picked day in the browser's time zone", async () => {
    // 2026-07-10 00:30 in Tokyo, still 2026-07-09 in UTC and New York.
    const value = Date.UTC(2026, 6, 9, 15, 30)
    await renderAt(DrizzleNuqsTableExample, {
      filters: [{ id: "releaseDate", value }],
    })
    expect(await findIphone()).toBeTruthy()
    expect(screen.queryByText("iPhone 15 Pro (2)")).toBeNull()
  }, 10_000)

  it("keeps the whole last day of a date range", async () => {
    // Jul 9 to Jul 10 in Tokyo, as the range picker sends: two midnights.
    const value = [Date.UTC(2026, 6, 8, 15), Date.UTC(2026, 6, 9, 15)]
    await renderAt(DrizzleNuqsTableExample, {
      filters: [{ id: "releaseDate", value }],
    })
    expect(await findIphone()).toBeTruthy()
    expect(screen.getByText("iPhone 15 Pro (2)")).toBeTruthy()
  }, 10_000)
})
