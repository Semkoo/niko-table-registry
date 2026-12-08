/**
 * The home page showcase swaps its filter toolbar by the Filter toggle and
 * its data source by the Mode toggle. Server mode asks a mock server for one
 * page at a time; a new row count must start from page 1.
 */
import { act, render, screen } from "@testing-library/react"
import { expect, test } from "vitest"

import { TableShowcase } from "@/registry/bases/base/examples/niko-table/table-showcase"

const press = (name: string) =>
  act(async () => screen.getByRole("button", { name }).click())
const findRange = (text: string) =>
  screen.findByText(text, {}, { timeout: 3000 })

test("filter toggle swaps the toolbar; mode toggle swaps the data source", async () => {
  render(<TableShowcase />)

  // Server-side + Menu (defaults): one page of 500 rows from the mock server
  expect(
    screen.getByRole("button", { name: "Menu" }).getAttribute("aria-pressed"),
  ).toBe("true")
  // Search is in every filter style
  expect(screen.getByPlaceholderText("Search products...")).toBeTruthy()
  expect(await findRange("1-10 of 500 items")).toBeTruthy()

  // Faceted: one button per column
  await press("Faceted")
  expect(screen.getByPlaceholderText("Search products...")).toBeTruthy()
  expect(screen.getAllByText("Category").length).toBeGreaterThan(1)

  // Client-side: all rows in the browser
  await press("Client-side")
  expect(
    screen
      .getByRole("button", { name: "Client-side" })
      .getAttribute("aria-pressed"),
  ).toBe("true")
  expect(await findRange("1-10 of 500 items")).toBeTruthy()
}, 10_000)

test("server mode: a new row count starts from page 1", async () => {
  render(<TableShowcase />)
  await findRange("1-10 of 500 items")

  await press("Go to next page, page 2")
  await findRange("11-20 of 500 items")

  await press("10K rows")
  expect(await findRange("1-10 of 10000 items")).toBeTruthy()
}, 10_000)

test("server mode: search is answered by the mock server", async () => {
  render(<TableShowcase />)
  await press("Faceted")
  await findRange("1-10 of 500 items")

  // 500 rows cycle 15 catalog names: "iPhone 15 Pro" is 1 of every 15
  const search = screen.getByPlaceholderText("Search products...")
  await act(async () => {
    const setValue = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!
    setValue.call(search, "iphone")
    search.dispatchEvent(new Event("input", { bubbles: true }))
  })
  expect(await findRange("1-10 of 34 items")).toBeTruthy()
}, 10_000)
