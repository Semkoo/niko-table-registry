import {
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/svelte"
import userEvent, { type UserEvent } from "@testing-library/user-event"
import type { Component } from "svelte"
import { afterEach, describe, expect, it, vi } from "vitest"
import AsideTable from "../../src/registry/svelte/examples/niko-table/aside.svelte"
import BasicTable from "../../src/registry/svelte/examples/niko-table/basic.svelte"
import ColumnPinningTable from "../../src/registry/svelte/examples/niko-table/column-pinning.svelte"
import FacetedTable from "../../src/registry/svelte/examples/niko-table/faceted.svelte"
import RowSelectionTable from "../../src/registry/svelte/examples/niko-table/row-selection.svelte"
import GroupingTable from "../../src/registry/svelte/examples/niko-table/grouping.svelte"
import InfiniteScrollTable from "../../src/registry/svelte/examples/niko-table/infinite-scroll-table.svelte"
import InfiniteScrollVirtualizedTable from "../../src/registry/svelte/examples/niko-table/infinite-scroll-virtualized-table.svelte"
import InlineEditTable from "../../src/registry/svelte/examples/niko-table/inline-edit.svelte"
import RowExpansionTable from "../../src/registry/svelte/examples/niko-table/row-expansion.svelte"
import TreeTable from "../../src/registry/svelte/examples/niko-table/tree-table.svelte"
import VirtualizationTable from "../../src/registry/svelte/examples/niko-table/virtualization-table.svelte"
import { cellsOf, fakeLayout, firstCells, rowOf } from "./helpers"

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const click = (name: string | RegExp) =>
  userEvent.click(screen.getByRole("button", { name }))
const search = (value: string) =>
  fireEvent.input(screen.getByLabelText("Search table"), { target: { value } })
const body = (container: Element) => container.querySelector("tbody")!

it.each(
  Object.entries({
    GroupingTable,
    InfiniteScrollTable,
    InfiniteScrollVirtualizedTable,
    InlineEditTable,
    RowExpansionTable,
    TreeTable,
    VirtualizationTable,
  }),
)("%s says that nothing matches, and starts over", async (_, example) => {
  // Without a layout, a virtual body draws the last rows there are.
  fakeLayout()
  const { container } = render(example as Component)
  await expect
    .poll(() => firstCells(container).length, { timeout: 3000 })
    .toBeGreaterThan(3)
  // Only the first ones: later pages may still be loading.
  const start = () =>
    [...container.querySelectorAll<HTMLElement>("tbody tr[data-row-id]")]
      .slice(0, 4)
      .map(row => row.dataset.rowId)
  const before = start()
  await search("zzzz")
  await screen.findByText("No matches found")
  await click("Reset All State")
  await expect.poll(start).toEqual(before)
})

it("the virtualized infinite scroll table filters by status", async () => {
  fakeLayout()
  const { container } = render(InfiniteScrollVirtualizedTable)
  await expect
    .poll(() => cellsOf(container, "name"), { timeout: 3000 })
    .toContain("Product 1")
  expect(new Set(cellsOf(container, "status")).size).toBeGreaterThan(1)
  await click("Status")
  await userEvent.click(
    await screen.findByRole("option", { name: /Low Stock/ }),
  )
  await expect
    .poll(() => new Set(cellsOf(container, "status")))
    .toEqual(new Set(["Low Stock"]))
})

describe("the tree table", () => {
  const box = (name: string) => screen.getByRole("checkbox", { name })
  const state = (name: string) => box(name).getAttribute("aria-checked")

  it("deletes the picked tasks, with the ones under them", async () => {
    const { container } = render(TreeTable)
    expect(body(container).textContent).toContain("Website Redesign")
    await userEvent.click(box("Select Website Redesign"))
    await click("Delete Selected")
    expect(body(container).textContent).not.toContain("Website Redesign")
    expect(screen.queryByRole("button", { name: "Delete Selected" })).toBeNull()
  })

  it("shows nothing as selected once all is deleted", async () => {
    render(TreeTable)
    await userEvent.click(box("Select all"))
    await click("Delete Selected")
    await userEvent.click(box("Select all"))
    expect(state("Select all")).toBe("false")
  })

  it("picks a project with what is under it, and the other way round", async () => {
    render(TreeTable)
    await click("Open Mobile App")
    await userEvent.click(box("Select iOS Development"))
    expect(state("Select Mobile App")).toBe("mixed")
    expect(state("Select all")).toBe("mixed")
    await userEvent.click(box("Select Android Development"))
    expect(state("Select Mobile App")).toBe("true")
    await userEvent.click(box("Select Mobile App"))
    expect(state("Select iOS Development")).toBe("false")
    await userEvent.click(box("Select iOS Development"))
    // From half to all.
    await userEvent.click(box("Select Mobile App"))
    expect(state("Select Android Development")).toBe("true")
    await userEvent.click(box("Select all"))
    expect(state("Select API Development")).toBe("true")
  })

  it("opens what holds a match, and keeps the projects above it", async () => {
    const { container } = render(TreeTable)
    await search("WIREFRAMES")
    await expect
      .poll(() => firstCells(container))
      .toEqual(["Website Redesign", "UI/UX Design", "Wireframes"])
  })

  it("opens and closes every level", async () => {
    const { container } = render(TreeTable)
    await click("Expand All")
    expect(firstCells(container)).toHaveLength(10)
    expect(body(container).textContent).toContain("Wireframes")
    await click("Collapse All")
    expect(firstCells(container)).toHaveLength(4)
  })
})

it("shows the items of an open order", async () => {
  const { container } = render(RowExpansionTable)
  expect(container.textContent).not.toContain("Wireless Headphones")
  await click("Details of ORD-001")
  expect(container.textContent).toContain("Wireless Headphones")
  expect(container.textContent).toContain("$459.97")
})

it("opens and closes every group, with the sum of each", async () => {
  const { container } = render(GroupingTable)
  await click("Collapse All")
  expect(firstCells(container)).toHaveLength(3)
  expect(body(container).textContent).toContain("$1,977.98")
  await click("Expand All")
  expect(firstCells(container)).toHaveLength(10)
})

describe("the inline edit table", () => {
  const start = async () => {
    const user = userEvent.setup()
    const { container } = render(InlineEditTable)
    await click("Edit Running Shoes")
    const name = screen.getByLabelText<HTMLInputElement>("Name")
    // Ready to type, and still there after a letter.
    expect(document.activeElement).toBe(name)
    await user.clear(name)
    return { user, name, container }
  }

  it("keeps editing on the keys that confirm Japanese text", async () => {
    const { user, name } = await start()
    await user.keyboard("Trail Shoes")
    for (const key of ["Enter", "Escape"])
      for (const init of [{ isComposing: true }, { keyCode: 229 }])
        await fireEvent.keyDown(name, { key, ...init })
    expect(screen.getByLabelText("Name")).toBe(name)
    await user.keyboard("{Enter}")
    expect(screen.queryByLabelText("Name")).toBeNull()
  })

  it.each([
    ["Enter", (user: UserEvent) => user.keyboard("Trail Shoes{Enter}")],
    ["Escape", (user: UserEvent) => user.keyboard("{Escape}")],
    [
      "Save",
      (user: UserEvent) => user.keyboard("Shoe").then(() => click("Save")),
    ],
    ["Cancel", () => click("Cancel")],
  ])("gives the focus back to the row's Edit button: %s", async (_, end) => {
    const { user, container } = await start()
    await end(user)
    expect(screen.queryByLabelText("Name")).toBeNull()
    const focused = document.activeElement!
    expect(focused.getAttribute("aria-label")).toMatch(/^Edit /)
    expect(focused.closest("tr")).toBe(rowOf(container, "2"))
  })

  it("saves with Enter", async () => {
    const { user, name, container } = await start()
    await user.keyboard("Trail Shoes")
    expect(document.activeElement).toBe(name)
    const price = screen.getByLabelText("Price in dollars")
    await user.clear(price)
    await user.type(price, "12.5{Enter}")
    expect(body(container).textContent).toContain("Trail Shoes")
    expect(body(container).textContent).toContain("$12.50")
    expect(screen.queryByLabelText("Name")).toBeNull()
  })

  it("drops the change with Escape", async () => {
    const { user, container } = await start()
    await user.keyboard("Trail Shoes{Escape}")
    expect(body(container).textContent).toContain("Running Shoes")
    expect(body(container).textContent).not.toContain("Trail Shoes")
  })

  it("closes the row when the table starts over", async () => {
    await start()
    await click("Reset All State")
    expect(screen.queryByLabelText("Name")).toBeNull()
  })

  it("says what is wrong, and saves nothing", async () => {
    const { user } = await start()
    await user.clear(screen.getByLabelText("Price in dollars"))
    await click("Save")
    expect(
      screen.getAllByRole("alert").map(alert => alert.textContent.trim()),
    ).toEqual(["Name is required", "Enter a positive price"])
    expect(screen.getByLabelText("Name").getAttribute("aria-invalid")).toBe(
      "true",
    )
  })
})

it("filters the products by status", async () => {
  fakeLayout()
  const { container } = render(InfiniteScrollTable)
  await screen.findByText(/Loaded 20 of 500/, {}, { timeout: 3000 })
  await click("Status")
  await userEvent.click(
    await screen.findByRole("option", { name: /Out of Stock/ }),
  )
  await expect
    .poll(() => cellsOf(container, "status"))
    .toEqual(["Out of Stock"])
})

it("loads the next products at the bottom, one request at a time", async () => {
  vi.useFakeTimers()
  const { container } = render(InfiniteScrollTable)
  const loaded = () => container.textContent.match(/Loaded (\d+) of 500/)![1]
  await vi.advanceTimersByTimeAsync(1000)
  expect(loaded()).toBe("20")
  const box = container.querySelector('[data-slot="table-container"]')!
  Object.defineProperties(box, {
    scrollHeight: { value: 1000, configurable: true },
    clientHeight: { value: 500, configurable: true },
  })
  const scrollTo = async (top: number) => {
    box.scrollTop = top
    await fireEvent.scroll(box)
    await vi.advanceTimersByTimeAsync(50)
  }
  await scrollTo(100)
  await vi.advanceTimersByTimeAsync(1000)
  expect(loaded()).toBe("20")
  await scrollTo(480)
  await scrollTo(490)
  await scrollTo(500)
  expect(within(body(container)).getByText(/Loading more/)).toBeTruthy()
  await vi.advanceTimersByTimeAsync(1000)
  expect(loaded()).toBe("40")
  expect(firstCells(container)).toHaveLength(40)
})

it("puts the table back as it started", async () => {
  const { container } = render(FacetedTable)
  const before = firstCells(container)
  await fireEvent.input(screen.getByLabelText("Search table"), {
    target: { value: "macbook" },
  })
  await expect.poll(() => firstCells(container)).toEqual(["MacBook Pro 16"])
  await click("Reset All State")
  await expect.poll(() => firstCells(container)).toEqual(before)
})

it("hides a column from the view menu of the basic table", async () => {
  render(BasicTable)
  await userEvent.click(
    screen.getByRole("combobox", { name: "Toggle columns" }),
  )
  await userEvent.click(await screen.findByRole("option", { name: "Brand" }))
  expect(screen.queryByText("Samsung")).toBeNull()
})

it("selects and drops every row of the page in the header", async () => {
  render(RowSelectionTable)
  const all = screen.getByRole("checkbox", { name: "Select all" })
  const state = () => all.getAttribute("aria-checked")
  await userEvent.click(screen.getByRole("checkbox", { name: /John Doe/ }))
  expect(state()).toBe("mixed")
  await userEvent.click(all)
  expect(state()).toBe("true")
  await userEvent.click(all)
  expect(state()).toBe("false")
  expect(screen.queryAllByRole("checkbox", { checked: true })).toEqual([])
})

it("does not show all as selected when nothing was there to select", async () => {
  const { container } = render(RowSelectionTable)
  const all = () => screen.getByRole("checkbox", { name: "Select all" })
  await search("zzzz")
  await screen.findByText("No matches found")
  await userEvent.click(all())
  expect(all().getAttribute("aria-checked")).toBe("false")
  await search("")
  await expect.poll(() => firstCells(container).length).toBe(5)
  expect(all().getAttribute("aria-checked")).toBe("false")
})

it("exports only the picked customers", async () => {
  const blobs: Blob[] = []
  vi.stubGlobal("URL", {
    createObjectURL: (blob: Blob) => (blobs.push(blob), "blob:x"),
    revokeObjectURL() {},
  })
  try {
    render(RowSelectionTable)
    const john = screen.getByRole("checkbox", { name: "Select John Doe" })
    await userEvent.click(john)
    expect(john.getAttribute("aria-checked")).toBe("true")
    // jsdom cannot follow the download link.
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {})
    await click("Export Selected")
    await click("Select None")
    expect(john.getAttribute("aria-checked")).toBe("false")
  } finally {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  }
  const csv = await blobs[0]!.text()
  expect(csv).toContain("John Doe")
  expect(csv).not.toContain("Jane Smith")
})

it("deletes the picked customers, also those on other pages", async () => {
  const { container } = render(RowSelectionTable)
  await userEvent.click(
    screen.getByRole("checkbox", { name: "Select John Doe" }),
  )
  expect(container.textContent).toContain("row selected")
  await click("Delete Selected")
  expect(container.querySelector("tbody")!.textContent).not.toContain(
    "John Doe",
  )
  await click("Select All")
  await click("Delete Selected")
  expect(screen.getByText("No customers found")).toBeTruthy()
  expect(screen.queryByRole("button", { name: "Delete Selected" })).toBeNull()
})

it("opens one panel at a time, and filters from the other", async () => {
  const { container } = render(AsideTable)
  const panel = (name: string) => screen.queryByRole("complementary", { name })
  await click("View Jane Smith")
  expect(panel("Customer")!.textContent).toContain("jane@techco.com")
  await click("Filters")
  expect(panel("Customer")).toBeNull()
  await userEvent.click(
    within(panel("Filters")!).getByRole("checkbox", { name: "TechCo" }),
  )
  expect(container.querySelectorAll("tbody tr[data-row-id]")).toHaveLength(1)
  // A click on the row itself opens it too.
  await userEvent.click(screen.getByText("jane@techco.com"))
  expect(panel("Filters")).toBeNull()
  await userEvent.click(
    within(panel("Customer")!).getByRole("button", { name: "Close" }),
  )
  expect(panel("Customer")).toBeNull()
})

it("unpins a column from outside its header", async () => {
  const { container } = render(ColumnPinningTable)
  const pinned = () =>
    [...container.querySelectorAll<HTMLElement>("th")]
      .filter(th => th.style.position === "sticky")
      .map(th => th.dataset.colId)
  const customer = container.querySelector<HTMLElement>(
    "th[data-col-id=customer]",
  )!
  await userEvent.click(within(customer).getByRole("button"))
  await userEvent.click(
    await screen.findByRole("menuitem", { name: "Pin to Left" }),
  )
  expect(pinned()).toEqual(["id", "customer", "actions"])
  // The closing menu lets go of the page a moment later.
  await waitFor(() => expect(document.body.style.pointerEvents).toBe(""))
  await click("Reset pinning")
  expect(pinned()).toEqual(["id", "actions"])
})
