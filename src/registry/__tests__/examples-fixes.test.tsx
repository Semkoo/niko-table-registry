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
import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import AdvancedNuqsStateExample from "../bases/base/examples/niko-table/advanced-nuqs-state"
import AllFeaturesTableExample from "../bases/base/examples/niko-table/all-features-table"
import BasicStateExample from "../bases/base/examples/niko-table/basic-state"

type ExampleModule = { default: React.ComponentType }

const examples = import.meta.glob<ExampleModule>(
  "../bases/base/examples/niko-table/*.tsx",
)
const blocks = import.meta.glob<ExampleModule>(
  "../bases/base/blocks/*-table/*-table.tsx",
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

const ZONES = [
  "Pacific/Auckland",
  "Pacific/Kiritimati",
  "America/Los_Angeles",
  "UTC",
]

/** Load an example as a browser does: its data built in the current zone. */
async function loadExample(name: string) {
  vi.resetModules()
  const mod = await examples[`../bases/base/examples/niko-table/${name}.tsx`]!()
  // table-showcase has only a named export.
  return mod.default ?? Object.values(mod)[0]!
}

/** The open calendar's button for a M/D/YYYY day. */
function dayButton(day: string) {
  const [m, d, y] = day.split("/")
  const iso = `${y}-${m!.padStart(2, "0")}-${d!.padStart(2, "0")}`
  return document.querySelector<HTMLElement>(
    `[data-day="${iso}"]:not([data-outside]) button`,
  )!
}

describe("daysAgo dates in every zone (#438)", () => {
  // The static page is built in UTC; the browser must write the same days.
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
    ].flatMap(name => ZONES.map(zone => [name, zone])),
  )("%s shows the day in its data in %s", async (name, zone) => {
    process.env.TZ = zone
    const Example = await loadExample(name)
    await act(async () => {
      render(<Example />)
    })
    const source = readFileSync(
      join(root, "base", "examples", "niko-table", `${name}.tsx`),
      "utf8",
    )
    // daysAgo(n) is the calendar day n days before Jul 15, 2026, everywhere.
    const days = new Set(
      [...source.matchAll(/daysAgo\((\d+)\)/g)].map(([, n]) =>
        new Date(Date.UTC(2026, 6, 15 - Number(n))).toLocaleDateString(
          "en-US",
          { timeZone: "UTC" },
        ),
      ),
    )
    const shown = document.body.textContent!.match(/\d{1,2}\/\d{1,2}\/\d{4}/g)
    expect(shown).not.toBeNull()
    for (const day of shown!) expect(days).toContain(day)
  })
})

describe("date filters keep the day a row shows (#459)", () => {
  afterEach(() => {
    vi.useRealTimers()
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
      "table-showcase",
      "server-side-state",
      "server-side-nuqs-state",
      "drizzle-state",
      "drizzle-nuqs-state",
    ].flatMap(name => ZONES.map(zone => [name, zone])),
  )(
    "%s: a range on a row's shown day keeps the row in %s",
    async (name, zone) => {
      process.env.TZ = zone
      // The calendar opens on today's month: make that the data's month.
      vi.useFakeTimers({ toFake: ["Date"] })
      vi.setSystemTime(new Date(2026, 6, 15, 12))
      const Example = await loadExample(name)
      const user = userEvent.setup()
      await act(async () => {
        render(<Example />)
      })
      const day = (await screen.findAllByText(/^7\/\d{1,2}\/2026$/))[0]!
        .textContent!
      const days = () =>
        screen
          .getAllByRole("row")
          .map(row => row.textContent!.match(/\d{1,2}\/\d{1,2}\/\d{4}/)?.[0])
          .filter(Boolean)
      // Every row shown with that day must stay, not only some of them.
      const count = days().filter(d => d === day).length
      const header = screen.getByRole("columnheader", { name: /Release Date/ })
      await user.click(
        within(header).getByRole("button", {
          name: /^(Filter by date|Column Actions)$/,
        }),
      )
      await user.click(
        await screen.findByRole("button", { name: "Pick a date" }),
      )
      // One click picks a range that starts and ends on that day.
      await user.click(dayButton(day))
      await waitFor(
        () => {
          const shown = days()
          expect(shown.length).toBeGreaterThanOrEqual(Math.max(count, 1))
          for (const other of shown) expect(other).toBe(day)
        },
        { timeout: 5000 },
      )
    },
    15_000,
  )

  // These blocks show UTC days ("Nov 1"), so their filters compare UTC days.
  it.each(
    [
      ["orders-table", "Placed"],
      ["invoices-table", "Due"],
    ].flatMap(([name, column]) => ZONES.map(zone => [name, column, zone])),
  )(
    "%s: a range on a row's shown %s day keeps the row in %s",
    async (name, column, zone) => {
      process.env.TZ = zone
      vi.useFakeTimers({ toFake: ["Date"] })
      vi.setSystemTime(new Date(2026, 10, 15, 12))
      vi.resetModules()
      const Block = (
        await blocks[`../bases/base/blocks/${name}/${name}.tsx`]!()
      ).default
      const user = userEvent.setup()
      await act(async () => {
        render(<Block />)
      })
      const index = screen
        .getAllByRole("columnheader")
        .findIndex(header => header.textContent!.includes(column!))
      const days = () =>
        screen
          .getAllByRole("row")
          .map(
            row =>
              row.querySelectorAll("td")[index]?.querySelector("span")
                ?.textContent ?? "",
          )
          .map(text => /^Nov (\d{1,2})\b/.exec(text)?.[1])
          .filter(Boolean)
      const day = days()[0]!
      // Every row shown with that day must stay, not only some of them.
      const count = days().filter(d => d === day).length
      await user.click(screen.getByRole("button", { name: column }))
      await user.click(dayButton(`11/${day}/2026`))
      await waitFor(() => {
        const shown = days()
        expect(shown.length).toBeGreaterThanOrEqual(Math.max(count, 1))
        for (const other of shown) expect(other).toBe(day)
      })
    },
    15_000,
  )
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
