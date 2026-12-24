/**
 * Drives real registry examples the way a user does — clicking the sort menu,
 * typing in search, paging, selecting and expanding rows — and asserts the
 * rendered rows change. The API-level coverage lives in
 * `registry-base/__tests__/table-features.test.tsx`; this file
 * proves the wiring between the components and TanStack Table v9 still holds.
 */
import * as React from "react"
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

import BasicExample from "../bases/base/examples/niko-table/basic"
import SearchExample from "../bases/base/examples/niko-table/search"
import RowSelectionExample from "../bases/base/examples/niko-table/row-selection"
import RowExpansionExample from "../bases/base/examples/niko-table/row-expansion"
import FacetedExample from "../bases/base/examples/niko-table/faceted"
import FilterPromptStateExample from "../bases/base/examples/niko-table/filter-prompt-state"

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

/** Text of the given column across all rendered body rows. */
function columnValues(columnIndex: number) {
  return Array.from(document.querySelectorAll("tbody tr")).map(
    row => row.querySelectorAll("td")[columnIndex]?.textContent?.trim() ?? "",
  )
}

async function renderExample(Component: React.ComponentType) {
  const user = userEvent.setup()
  await act(async () => {
    render(<Component />)
  })
  return user
}

/**
 * Mounts an example that loads its data through a simulated request and waits
 * for the skeleton to be replaced by real rows.
 */
async function renderAsyncExample(Component: React.ComponentType) {
  const user = userEvent.setup()
  await act(async () => {
    render(<Component />)
  })
  await waitFor(
    () => {
      expect(columnValues(0).filter(Boolean).length).toBeGreaterThan(0)
    },
    { timeout: 4000 },
  )
  return user
}

/** Opens the sort dropdown on a header and picks one of its options. */
async function sortViaMenu(
  user: ReturnType<typeof userEvent.setup>,
  headerName: string,
  option: RegExp,
) {
  const header = screen
    .getAllByRole("columnheader")
    .find(cell => cell.textContent?.startsWith(headerName))
  expect(header, `no header matching ${headerName}`).toBeTruthy()

  await user.click(
    within(header!).getByRole("button", { name: /sort column/i }),
  )
  await user.click(await screen.findByRole("menuitem", { name: option }))
}

describe("example interactions", () => {
  it("sorts text through the column sort menu, both directions", async () => {
    const user = await renderExample(BasicExample)

    const initial = columnValues(0)
    await sortViaMenu(user, "Product", /^Asc$/)
    const ascending = columnValues(0)

    expect(ascending).not.toEqual(initial)
    expect(ascending).toEqual([...ascending].sort((a, b) => a.localeCompare(b)))

    await sortViaMenu(user, "Product", /^Desc$/)
    const descending = columnValues(0)
    expect(descending).toEqual(
      [...descending].sort((a, b) => b.localeCompare(a)),
    )
    expect(descending).not.toEqual(ascending)
  })

  it("sorts a numeric column low to high", async () => {
    const user = await renderExample(BasicExample)

    await sortViaMenu(user, "Price", /low to high/i)
    const prices = columnValues(2).map(text =>
      Number(text.replace(/[^\d.]/g, "")),
    )
    expect(prices).toEqual([...prices].sort((a, b) => a - b))
  })

  it("clears a sort back to the original order", async () => {
    const user = await renderExample(BasicExample)

    const initial = columnValues(0)
    await sortViaMenu(user, "Product", /^Asc$/)
    expect(columnValues(0)).not.toEqual(initial)

    await sortViaMenu(user, "Product", /clear sort/i)
    expect(columnValues(0)).toEqual(initial)
  })

  it("filters rows from the search box and clears back", async () => {
    const user = await renderAsyncExample(SearchExample)

    const before = columnValues(0)
    expect(before.filter(Boolean).length).toBeGreaterThan(0)

    const search = screen.getByRole("textbox", { name: /search table/i })
    await user.type(search, "acme")

    const filtered = columnValues(0)
    expect(filtered.length).toBeLessThan(before.length)
    expect(filtered.length).toBeGreaterThan(0)

    await user.clear(search)
    expect(columnValues(0)).toEqual(before)
  })

  it("shows the empty state when the search matches nothing", async () => {
    const user = await renderAsyncExample(SearchExample)
    const search = screen.getByRole("textbox", { name: /search table/i })

    await user.type(search, "zzzznotathing")
    expect(await screen.findByText(/no matches found/i)).toBeTruthy()
    expect(document.querySelectorAll("tbody td").length).toBe(1)
  })

  it("filters through a faceted filter menu", async () => {
    const user = await renderExample(FacetedExample)

    const before = document.querySelectorAll("tbody tr").length
    await user.click(screen.getByRole("button", { name: /^Category$/ }))

    const [option] = await screen.findAllByRole("option")
    await user.click(option!)

    expect(document.querySelectorAll("tbody tr").length).toBeLessThan(before)
  })

  it("pages forward and back", async () => {
    const user = await renderExample(BasicExample)

    const firstPage = columnValues(0)
    await user.click(screen.getByRole("button", { name: /go to next page/i }))
    expect(columnValues(0)).not.toEqual(firstPage)

    await user.click(
      screen.getByRole("button", { name: /go to previous page/i }),
    )
    expect(columnValues(0)).toEqual(firstPage)
  })

  it("selects a single row and then every row on the page", async () => {
    const user = await renderExample(RowSelectionExample)

    const rowCheckboxes = screen.getAllByRole("checkbox", {
      name: /select row/i,
    })
    await user.click(rowCheckboxes[0]!)
    expect(rowCheckboxes[0]!.getAttribute("aria-checked")).toBe("true")

    await user.click(screen.getByRole("checkbox", { name: /select all/i }))
    for (const checkbox of screen.getAllByRole("checkbox", {
      name: /select row/i,
    })) {
      expect(checkbox.getAttribute("aria-checked")).toBe("true")
    }
  })

  it("expands a row to reveal its detail content", async () => {
    const user = await renderExample(RowExpansionExample)

    const before = document.querySelectorAll("tbody tr").length
    const expandButton = document.querySelector<HTMLButtonElement>(
      '[data-col-id="expand"] button',
    )
    expect(expandButton, "no expand control rendered").toBeTruthy()

    await user.click(expandButton!)
    expect(document.querySelectorAll("tbody tr").length).toBeGreaterThan(before)
  })
})

describe("filter prompt with state", () => {
  async function openPrompt(answers: string[]) {
    const asked: string[] = []
    vi.stubGlobal("LanguageModel", {
      availability: async () => "available",
      create: async () => ({
        clone: async () => ({
          prompt: async (text: string) => {
            asked.push(text)
            return answers[asked.length - 1]
          },
          destroy: () => {},
        }),
        destroy: () => {},
      }),
    })
    const user = await renderExample(FilterPromptStateExample)
    return {
      user,
      asked,
      active: () => {
        const list = screen.queryByRole("list", { name: "Active filters" })
        if (!list) return []
        return within(list)
          .getAllByRole("listitem")
          .map(item => item.textContent)
      },
      ask: async (text: string) => {
        await user.type(
          screen.getByRole("textbox", { name: /describe the filters/i }),
          `${text}{Enter}`,
        )
        await act(async () => {})
      },
      pick: async (column: RegExp, option: RegExp) => {
        const header = screen.getByRole("columnheader", { name: column })
        await user.click(
          within(header).getByRole("button", { name: "Filter column" }),
        )
        await user.click(await screen.findByRole("option", { name: option }))
        await user.keyboard("{Escape}")
      },
    }
  }

  it("stacks filters from the prompt and by hand, and says which is which", async () => {
    const { user, asked, active, ask, pick } = await openPrompt([
      "category in Electronics",
      "inStock = yes",
    ])
    await ask("electronics")
    expect(active()).toEqual(["WhereCategory is ElectronicsPrompt"])

    await pick(/^Brand/, /sony/i)
    expect(active()).toEqual([
      "WhereCategory is ElectronicsPrompt",
      "andBrand has any of SonyBy hand",
    ])

    // The next request sees both and keeps both.
    await ask("in stock")
    expect(asked[1]).toContain("brand in Sony")
    expect(active()).toEqual([
      "WhereCategory is ElectronicsPrompt",
      "andBrand has any of SonyBy hand",
      "andIn Stock is yesPrompt",
    ])

    await user.click(
      screen.getByRole("button", { name: "Remove Category is Electronics" }),
    )
    expect(active()).toHaveLength(2)
    expect(document.activeElement?.getAttribute("aria-label")).toBe(
      "Filters that are on",
    )
    await user.click(screen.getByRole("button", { name: "Clear Filters" }))
    expect(screen.getByText(/no filters yet/i)).toBeTruthy()
  })

  it("adds a filter by hand on top of an OR request", async () => {
    const { user, active, ask, pick } = await openPrompt([
      "price < 100 or inStock = no",
    ])
    await ask("under 100 or out of stock")
    await pick(/^Category/, /clothing/i)
    expect(active()).toEqual([
      "WherePrice is less than 100Prompt",
      "andCategory has any of ClothingBy hand",
      "orIn Stock is noPrompt",
      "andCategory has any of ClothingBy hand",
    ])
    expect(new Set(columnValues(1))).toEqual(new Set(["Clothing"]))

    // Removing the first filter of a group keeps the groups apart.
    await user.click(
      screen.getByRole("button", { name: "Remove In Stock is no" }),
    )
    expect(active()[2]).toMatch(/^orCategory .*Clothing/)
  })

  it("labels a filter by who set it last", async () => {
    const { user, active, ask, pick } = await openPrompt([
      "category in Clothing",
    ])
    await ask("clothing")
    await user.click(screen.getByRole("button", { name: /^Remove Category/ }))
    await pick(/^Category/, /clothing/i)
    expect(active()).toEqual(["WhereCategory is ClothingBy hand"])
  })

  it("keeps the text search next to an OR request, and as it is now on Undo", async () => {
    const { user, ask } = await openPrompt(["price < 50 or inStock = no"])
    const search = screen.getByRole<HTMLInputElement>("textbox", {
      name: "Search table",
    })
    await user.type(search, "sony")
    await waitFor(() => expect(columnValues(0)).toHaveLength(1))
    await ask("under 50 or out of stock")
    expect(search.value).toBe("sony")
    expect(columnValues(0).length).toBeLessThan(2)
    await user.clear(search)
    await waitFor(() => expect(columnValues(0).length).toBeGreaterThan(1))
    await user.type(search, "sony")
    await user.click(screen.getByRole("button", { name: "Undo" }))
    await waitFor(() => expect(columnValues(0)).toHaveLength(1))
    expect(search.value).toBe("sony")
  })
})
