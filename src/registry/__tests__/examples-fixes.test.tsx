/**
 * Regression tests for example bugs: dates west of UTC (#415), the URL-state
 * example's mode switch and reset (#416), the state panel's collapsible
 * (#417) and header triggers hidden on keyboard focus (#412).
 */
// A zone west of UTC, set before any Date is formatted: "2024-01-15" is UTC
// midnight, which is still January 14 here.
process.env.TZ = "America/Toronto"

import * as React from "react"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { act, cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it } from "vitest"

import AdvancedNuqsStateExample from "../bases/base/examples/niko-table/advanced-nuqs-state"
import AllFeaturesTableExample from "../bases/base/examples/niko-table/all-features-table"
import BasicStateExample from "../bases/base/examples/niko-table/basic-state"
import { daysAgo } from "../bases/base/niko-table/lib/format"

type ExampleModule = { default: React.ComponentType }

const examples = import.meta.glob<ExampleModule>(
  "../bases/base/examples/niko-table/*.tsx",
)

const BASES = ["base", "radix", "aria", "ui-sdk"]
const root = join(__dirname, "..", "bases")

afterEach(() => {
  cleanup()
  window.history.replaceState(null, "", "/")
})

describe("example dates (#415)", () => {
  it("runs in a zone west of UTC", () => {
    expect(new Date("2024-01-15").getDate()).toBe(14)
  })

  it.each([
    "column-pinning",
    "column-pinning-state",
    "column-resize",
    "column-resize-state",
    "row-expansion",
    "row-expansion-state",
  ])("%s shows the day in its data", async name => {
    const mod =
      await examples[`../bases/base/examples/niko-table/${name}.tsx`]!()
    const Example = mod.default
    await act(async () => {
      render(<Example />)
    })
    // Every day in the data, written as the cell writes it (M/D/YYYY).
    const source = readFileSync(
      join(root, "base", "examples", "niko-table", `${name}.tsx`),
      "utf8",
    )
    const days = new Set(
      [...source.matchAll(/date: "(\d{4})-(\d{2})-(\d{2})"/g)].map(
        ([, y, m, d]) => `${Number(m)}/${Number(d)}/${y}`,
      ),
    )
    const shown = document.body.textContent!.match(/\d{1,2}\/\d{1,2}\/\d{4}/g)
    expect(shown).toContain("1/15/2024")
    for (const day of shown!) expect(days).toContain(day)
  })
})

describe("daysAgo dates in every zone (#438)", () => {
  // Noon UTC is the next day in UTC+12 and later, so the static page
  // (built in UTC) and the browser wrote different days.
  afterEach(() => {
    process.env.TZ = "America/Toronto"
  })

  it.each(
    [
      "advanced",
      "advanced-state",
      "advanced-inline",
      "advanced-inline-state",
      "advanced-nuqs-state",
      "faceted",
      "faceted-state",
      "all-features-table",
    ].flatMap(name =>
      ["Pacific/Auckland", "Pacific/Kiritimati", "America/Los_Angeles"].map(
        zone => [name, zone],
      ),
    ),
  )("%s shows the day in its data in %s", async (name, zone) => {
    process.env.TZ = zone
    const mod =
      await examples[`../bases/base/examples/niko-table/${name}.tsx`]!()
    const Example = mod.default
    await act(async () => {
      render(<Example />)
    })
    const source = readFileSync(
      join(root, "base", "examples", "niko-table", `${name}.tsx`),
      "utf8",
    )
    const days = new Set(
      [...source.matchAll(/daysAgo\((\d+)\)/g)].map(([, n]) =>
        daysAgo(Number(n)).toLocaleDateString("en-US", { timeZone: "UTC" }),
      ),
    )
    const shown = document.body.textContent!.match(/\d{1,2}\/\d{1,2}\/\d{4}/g)
    expect(shown).not.toBeNull()
    for (const day of shown!) expect(days).toContain(day)
  })
})

describe("URL-state example (#416)", () => {
  it("switching to Inline drops the OR rules from the URL", async () => {
    const global = {
      filters: [
        {
          id: "brand",
          value: "apple",
          variant: "select",
          operator: "eq",
          filterId: "a",
          joinOperator: "or",
        },
        {
          id: "brand",
          value: "sony",
          variant: "select",
          operator: "eq",
          filterId: "b",
          joinOperator: "or",
        },
      ],
      joinOperator: "or",
    }
    window.history.replaceState(
      null,
      "",
      `/?global=${encodeURIComponent(JSON.stringify(global))}`,
    )
    const user = userEvent.setup()
    await act(async () => {
      render(<AdvancedNuqsStateExample />)
    })
    await user.click(screen.getByRole("button", { name: "Inline Filters" }))
    await waitFor(() => {
      expect(window.location.search).toContain("mode=inline")
      expect(window.location.search).not.toContain("global=")
    })
  })

  it("Reset All State unpins columns", async () => {
    window.history.replaceState(
      null,
      "",
      `/?pin=${encodeURIComponent(JSON.stringify({ start: ["name"], end: [] }))}`,
    )
    const user = userEvent.setup()
    await act(async () => {
      render(<AdvancedNuqsStateExample />)
    })
    await user.click(screen.getByRole("button", { name: "Reset All State" }))
    await waitFor(() => {
      expect(window.location.search).not.toContain("pin=")
    })
  })
})

describe("state panel (#417)", () => {
  it("no example uses a native <details>, in any tree", () => {
    for (const base of BASES) {
      const dir = join(root, base, "examples", "niko-table")
      for (const name of Object.keys(examples)) {
        const file = name.split("/").pop()!
        const source = readFileSync(join(dir, file), "utf8")
        expect(source, `${base}/${file}`).not.toMatch(/<details\b/)
      }
    }
  })

  it("opens and closes the full state by keyboard", async () => {
    const user = userEvent.setup()
    await act(async () => {
      render(<BasicStateExample />)
    })
    const trigger = screen.getByRole("button", {
      name: "View Full State Object",
    })
    expect(trigger.getAttribute("aria-expanded")).toBe("false")
    trigger.focus()
    await user.keyboard("{Enter}")
    expect(trigger.getAttribute("aria-expanded")).toBe("true")
    expect(screen.getByText("Column Visibility:")).toBeTruthy()
    await user.keyboard("{Enter}")
    expect(trigger.getAttribute("aria-expanded")).toBe("false")
  })
})

describe("header triggers and row menu (#412)", () => {
  it.each(["table-column-pin", "table-column-hide", "table-column-actions"])(
    "%s shows its trigger on keyboard focus, in every tree",
    file => {
      for (const base of BASES) {
        const source = readFileSync(
          join(root, base, "niko-table", "filters", `${file}.tsx`),
          "utf8",
        )
        for (const line of source
          .split("\n")
          .filter(l => l.includes("group-hover:opacity-100")))
          expect(line, `${base}/${file}`).toContain("focus-visible:opacity-100")
      }
    },
  )

  it("names the all-features row menu button", async () => {
    await act(async () => {
      render(<AllFeaturesTableExample />)
    })
    expect(
      screen.getAllByRole("button", { name: /^Open actions for / }).length,
    ).toBeGreaterThan(0)
  })
})
