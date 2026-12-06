/**
 * The home page Grid tab switches between the three filter styles: each one
 * shows its own pieces in the grid's toolbar.
 */
import { act, render, screen } from "@testing-library/react"
import { expect, test } from "vitest"

import { GridShowcase } from "../grid-showcase"

const press = (name: string) =>
  act(async () => screen.getByRole("button", { name }).click())

test("filter switch swaps the grid's filter pieces", async () => {
  render(<GridShowcase />)

  // Menu (default): the filter menu, no search box
  expect(
    screen.getByRole("button", { name: "Menu" }).getAttribute("aria-pressed"),
  ).toBe("true")
  expect(await screen.findByRole("button", { name: /^Filter/ })).toBeTruthy()
  expect(screen.queryByPlaceholderText("Search rows...")).toBeNull()

  // Faceted: search box plus Home Team and Status buttons
  await press("Faceted")
  expect(await screen.findByPlaceholderText("Search rows...")).toBeTruthy()
  expect(
    screen.getAllByRole("button", { name: /Home Team/ }).length,
  ).toBeGreaterThan(0)

  // Inline: the inline filter's add button
  await press("Inline")
  expect(
    await screen.findByRole("button", { name: "Open filter command menu" }),
  ).toBeTruthy()
  expect(screen.queryByPlaceholderText("Search rows...")).toBeNull()
}, 15_000)
