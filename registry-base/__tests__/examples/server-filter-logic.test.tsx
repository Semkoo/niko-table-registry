/**
 * The server examples' mock backends must return the rows the table itself
 * would match: rules read like SQL (AND before OR), and every operator the
 * filter menu sends is handled. The filters arrive through the URL (nuqs).
 */
import { act, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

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
      ([key, value]) => `${key}=${encodeURIComponent(JSON.stringify(value))}`,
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
  ["server-side-nuqs-state", ServerSideNuqsTableExample, 1318, 535, 2000],
  ["drizzle-nuqs-state", DrizzleNuqsTableExample, 299, 135, 500],
])("%s mock backend", (_, Example, mixed, appleOrSports, all) => {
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
