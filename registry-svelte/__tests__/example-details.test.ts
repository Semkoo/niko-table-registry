import { fireEvent, render, screen, within } from "@testing-library/svelte"
import userEvent, { type UserEvent } from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import GroupingTable from "../../src/registry/svelte/examples/niko-table/grouping.svelte"
import InfiniteScrollTable from "../../src/registry/svelte/examples/niko-table/infinite-scroll-table.svelte"
import InlineEditTable from "../../src/registry/svelte/examples/niko-table/inline-edit.svelte"
import RowExpansionTable from "../../src/registry/svelte/examples/niko-table/row-expansion.svelte"
import TreeTable from "../../src/registry/svelte/examples/niko-table/tree-table.svelte"
import { firstCells, rowOf } from "./helpers"

afterEach(() => void vi.useRealTimers())

const click = (name: string | RegExp) =>
  userEvent.click(screen.getByRole("button", { name }))
const body = (container: Element) => container.querySelector("tbody")!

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
