/**
 * The demos of the Svelte home page. The table's data comes from a mock server or
 * is all in the browser, and both switch between the three filter styles.
 */
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/svelte"
import GridShowcase from "../../src/registry/svelte/examples/niko-table/grid-showcase.svelte"
import TableShowcase from "../../src/registry/svelte/examples/niko-table/table-showcase.svelte"
import { fakeLayout } from "./helpers"

beforeEach(() => {
  vi.useFakeTimers()
  fakeLayout()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

/** Longer than the mock server takes, also for a change in a hurry. */
const settle = () => vi.advanceTimersByTimeAsync(1500)
const button = (name: string | RegExp) => screen.getByRole("button", { name })
const press = async (name: string | RegExp) => {
  await fireEvent.click(button(name))
  await settle()
}
const search = async (text: string) => {
  await fireEvent.input(screen.getByPlaceholderText("Search products..."), {
    target: { value: text },
  })
  await settle()
}
const isOn = (name: string) => button(name).getAttribute("aria-pressed")

it("switches the filters and where the rows are", async () => {
  render(TableShowcase)
  await settle()
  expect(isOn("Server-side")).toBe("true")
  expect(isOn("Menu")).toBe("true")
  expect(button(/^Filter$/)).toBeTruthy()
  screen.getByText("1-10 of 500 items")

  await press("Faceted")
  expect(screen.queryByRole("button", { name: /^Filter$/ })).toBeNull()
  expect(button("Category")).toBeTruthy()
  screen.getByPlaceholderText("Search products...")

  await press("Inline")
  expect(button("Open filter command menu")).toBeTruthy()

  await press("Client-side")
  expect(isOn("Client-side")).toBe("true")
  screen.getByText("1-10 of 500 items")
  screen.getByText(/All 500 rows are in the browser/)
})

it("keeps the filters when their style changes, not when the rows do", async () => {
  render(TableShowcase)
  await settle()
  // 500 rows go through 15 names, so "iPhone 15 Pro" is 34 of them.
  await search("iphone")
  screen.getByText("1-10 of 34 items")
  await press("Faceted")
  screen.getByText("1-10 of 34 items")
  await press("Client-side")
  screen.getByText("1-10 of 500 items")
})

it("finds the same rows on the server as in the browser", async () => {
  render(TableShowcase)
  await settle()
  const rows = () =>
    screen.getAllByRole("row").map(row => row.textContent?.trim())
  await search("apple")
  const server = rows()
  expect(server.length).toBe(11)
  await press("Client-side")
  await search("apple")
  expect(rows()).toEqual(server)
})

it("starts another number of rows at the first page", async () => {
  render(TableShowcase)
  await settle()
  await press(/next page/i)
  screen.getByText("11-20 of 500 items")
  await press("10K rows")
  screen.getByText("1-10 of 10000 items")
  screen.getByText(/built 10,000 rows in/)
})

it("switches the filters of the grid, and shows no state card", async () => {
  render(GridShowcase)
  await settle()
  // The column's title is a button too.
  const homeTeams = () => screen.getAllByRole("button", { name: "Home Team" })
  expect(homeTeams()).toHaveLength(1)
  expect(button(/^Filter$/)).toBeTruthy()
  screen.getByPlaceholderText("Search rows...")
  expect(screen.queryByText("Reset All State")).toBeNull()

  await press("Faceted")
  expect(screen.queryByRole("button", { name: /^Filter$/ })).toBeNull()
  expect(homeTeams()).toHaveLength(2)

  await press("Inline")
  expect(button("Open filter command menu")).toBeTruthy()
  screen.getByPlaceholderText("Search rows...")
})

it("builds more rows only when asked", async () => {
  const from = vi.spyOn(Array, "from")
  const most = () =>
    Math.max(
      ...from.mock.calls.map(
        ([list]) => Number((list as Partial<unknown[]>)?.length) || 0,
      ),
    )
  render(TableShowcase)
  await settle()
  expect(most()).toBe(500)
  await press("10K rows")
  expect(most()).toBe(10_000)
})
