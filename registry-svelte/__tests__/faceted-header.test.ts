import { render, screen, waitFor } from "@testing-library/svelte"
import userEvent, { type UserEvent } from "@testing-library/user-event"
import { tick } from "svelte"
import { describe, expect, it } from "vitest"
import { buttonVariants } from "#lib/components/ui/button/index.js"
import FacetedHeader from "./fixtures/FacetedHeader.svelte"
import FilterButtons from "./fixtures/FilterButtons.svelte"
import {
  captured,
  expectFocusOnPress,
  firstCells,
  scrollsOnOpen,
} from "./helpers"

const options = () =>
  screen
    .queryAllByRole("option")
    .map(option => option.textContent!.replaceAll(/\s+/g, " ").trim())
const openMenu = async (user: UserEvent) => {
  await user.click(screen.getByRole("button", { name: "Filter column" }))
  await screen.findByPlaceholderText("Name")
}

describe("the header's filter menu", () => {
  it("filters its column", async () => {
    const user = userEvent.setup()
    const { container } = render(FacetedHeader, { menu: { multiple: true } })
    const funnel = screen.getByRole("button", { name: "Filter column" })
    expect(funnel.className).not.toContain("text-primary")
    await openMenu(user)
    expect(options()).toEqual(["Ann 1", "Bob 2"])
    await user.click(screen.getByRole("option", { name: /Bob/ }))
    expect(firstCells(container)).toHaveLength(2)
    expect(funnel.className).toContain("text-primary")
    // Picking one does not take the others away.
    expect(options().slice(0, 2)).toEqual(["Ann 1", "Bob 2"])
  })

  it("does not move the page when it opens, and has the focus when clicked", async () => {
    render(FacetedHeader, { menu: {} })
    expect(await scrollsOnOpen(() => openMenu(userEvent.setup()))).toBe(false)
    await userEvent.keyboard("{Escape}")
    await expectFocusOnPress(
      screen.getByRole("button", { name: "Filter column" }),
    )
  })

  it("hides options of yours with no rows, unless selected", async () => {
    render(FacetedHeader, {
      menu: {
        multiple: true,
        options: [
          { value: "Ann", label: "Ann" },
          { value: "Cat", label: "Cat" },
          { value: "Dan", label: "Dan", count: 4 },
        ],
      },
    })
    await openMenu(userEvent.setup())
    expect(options()).toEqual(["Ann 1", "Dan 4"])
    captured.table.getColumn("name")!.setFilterValue(["Cat"])
    await tick()
    expect(options()).toEqual(["Ann 1", "Cat 0", "Dan 4", "Clear filters"])
  })
})

describe("filter options in the actions menu", () => {
  it("filter from the menu, and typing stays in the box", async () => {
    const user = userEvent.setup()
    const { container } = render(FacetedHeader)
    await user.click(screen.getByRole("button", { name: "Column Actions" }))
    const box = await screen.findByPlaceholderText<HTMLInputElement>("Name")
    expect(screen.getByText("Column Multi Select")).toBeTruthy()
    await user.click(box)
    await user.keyboard("bo")
    expect(box.value).toBe("bo")
    expect(document.activeElement).toBe(box)
    expect(options()).toEqual(["Bob 2"])
    await user.keyboard("{Enter}")
    expect(firstCells(container)).toHaveLength(2)
    // Still open, for a second pick.
    expect(screen.getByPlaceholderText("Name")).toBe(box)
  })

  it("Tab goes on to the menu's other choices", async () => {
    const user = userEvent.setup()
    render(FacetedHeader)
    await user.click(screen.getByRole("button", { name: "Column Actions" }))
    await user.click(await screen.findByPlaceholderText("Name"))
    await user.keyboard("{Tab}")
    expect(document.activeElement).toBe(
      screen.getByRole("menuitem", { name: "Asc" }),
    )
  })
})

describe("hiding a column from its header", () => {
  const both = [{ accessorKey: "name" }, { accessorKey: "age" }] as const
  const heads = () => screen.queryAllByRole("columnheader", { hidden: true })

  it("works from a button of its own", async () => {
    const user = userEvent.setup()
    render(FacetedHeader, { menu: {}, columns: [...both] })
    await user.click(screen.getAllByRole("button", { name: "Hide column" })[1]!)
    await user.click(
      await screen.findByRole("menuitem", { name: "Hide Column" }),
    )
    expect(captured.table.atoms.columnVisibility.get()).toEqual({ age: false })
    await waitFor(() => expect(heads()).toHaveLength(1))
  })

  it("works from the actions menu, but not for a column that must stay", async () => {
    const user = userEvent.setup()
    render(FacetedHeader, {
      columns: [both[0], { ...both[1], enableHiding: false }],
    })
    const menus = screen.getAllByRole("button", { name: "Column Actions" })
    await user.click(menus[1]!)
    await screen.findByRole("menuitem", { name: "Asc" })
    expect(screen.queryByRole("menuitem", { name: "Hide Column" })).toBeNull()
    await user.keyboard("{Escape}")
    await waitFor(() => expect(document.body.style.pointerEvents).toBe(""))
    await user.click(menus[0]!)
    await user.click(
      await screen.findByRole("menuitem", { name: "Hide Column" }),
    )
    expect(captured.table.atoms.columnVisibility.get()).toEqual({ name: false })
  })
})

/** The classes that only this look has. */
const only = (look: Parameters<typeof buttonVariants>[0]) => {
  const plain = new Set(buttonVariants().split(" "))
  return buttonVariants(look)
    .split(" ")
    .filter(name => !plain.has(name) && /^(bg|border|text|h|px)-/.test(name))
}
const buttonLooks = () =>
  ["column", "toolbar"].map(id => screen.getByTestId(id).className.split(" "))

it("the buttons of filters take a look of your own", async () => {
  const { rerender } = render(FilterButtons)
  const wanted = only({ variant: "destructive" })
  expect(wanted.length).toBeGreaterThan(0)
  await rerender({ variant: "destructive" })
  for (const look of buttonLooks())
    expect(look).toEqual(expect.arrayContaining(wanted))
})

it("the buttons of filters take a size of your own", async () => {
  const { rerender } = render(FilterButtons)
  const [column, toolbar] = buttonLooks()
  expect(column).toContain("size-7")
  expect(toolbar).toContain("h-8")
  await rerender({ size: "lg" })
  for (const look of buttonLooks()) {
    expect(look).toContain("h-10")
    expect(look).not.toContain("size-7")
  }
})
