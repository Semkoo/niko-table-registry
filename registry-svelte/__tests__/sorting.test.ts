import { render, screen, waitFor } from "@testing-library/svelte"
import userEvent, { type UserEvent } from "@testing-library/user-event"
import { tick } from "svelte"
import { describe, expect, it } from "vitest"
import type { DataTableColumns } from "#lib/components/niko-table/types.js"
import Sortable from "./fixtures/Sortable.svelte"
import { captured, firstCells, people, type Person } from "./helpers"

const sortable: DataTableColumns<Person> = [
  { accessorKey: "name" },
  { accessorKey: "age", meta: { variant: "number" } },
]
const root = { data: people(12), columns: sortable }

const sorting = () => captured.table.atoms.sorting.get()
const open = async (user: UserEvent, index: number) => {
  // A closing menu gives the page its clicks back a moment later.
  await waitFor(() => expect(document.body.style.pointerEvents).toBe(""))
  await user.click(
    screen.getAllByRole("button", { name: /Sort column/ })[index]!,
  )
}

describe("the sort menu", () => {
  it("sorts both ways and clears", async () => {
    const user = userEvent.setup()
    const { container } = render(Sortable, { root })
    await open(user, 0)
    await user.click(await screen.findByRole("menuitem", { name: "Desc" }))
    expect(sorting()).toEqual([{ id: "name", desc: true }])
    expect(firstCells(container)[0]).toBe("Person 11")

    await open(user, 0)
    await user.click(await screen.findByRole("menuitem", { name: "Asc" }))
    expect(sorting()).toEqual([{ id: "name", desc: false }])

    await open(user, 0)
    await user.click(
      await screen.findByRole("menuitem", { name: "Clear Sort" }),
    )
    expect(sorting()).toEqual([])
    // Still there: the pieces keep sorting on, not the sort itself.
    await open(user, 0)
  })

  it("words the choices for the kind of column", async () => {
    const user = userEvent.setup()
    render(Sortable, { root })
    await open(user, 1)
    expect(
      await screen.findByRole("menuitem", { name: "Low to High" }),
    ).toBeTruthy()
    expect(screen.queryByRole("menuitem", { name: "Clear Sort" })).toBeNull()
  })

  it.each([
    ["a click", (user: UserEvent, item: Element) => user.click(item)],
    [
      "Enter",
      async (user: UserEvent, item: Element) => {
        ;(item as HTMLElement).focus()
        await user.keyboard("{Enter}")
      },
    ],
  ])("adds a second column with Shift and %s", async (_, choose) => {
    const user = userEvent.setup()
    render(Sortable, { root })
    captured.table.setSorting([{ id: "name", desc: false }])
    await tick()
    await open(user, 1)
    const item = await screen.findByRole("menuitem", { name: "High to Low" })
    await user.keyboard("{Shift>}")
    await choose(user, item)
    await user.keyboard("{/Shift}")
    expect(sorting()).toEqual([
      { id: "name", desc: false },
      { id: "age", desc: true },
    ])
    const buttons = screen.getAllByRole("button", {
      name: /Sort column/,
      hidden: true,
    })
    expect(buttons.map(button => button.textContent!.trim()[0])).toEqual([
      "1",
      "2",
    ])
  })

  it("is not there on a column that cannot sort", () => {
    render(Sortable, {
      root: {
        ...root,
        columns: [{ accessorKey: "name", enableSorting: false }],
      },
    })
    expect(screen.queryByRole("button", { name: /Sort column/ })).toBeNull()
    expect(screen.getByText("Name")).toBeTruthy()
  })
})

it("DataTableSortHint explains Shift, unless multi-sort is off", () => {
  const { unmount } = render(Sortable, { root })
  expect(screen.getByText(/to sort by more than one/)).toBeTruthy()
  unmount()
  const { container } = render(Sortable, {
    root: { ...root, config: { enableMultiSort: false } },
  })
  expect(container.textContent).not.toContain("Shift")
})

it("the column title is the title, else the label, else the id in words", () => {
  const titleOf = (column: object, title?: string) => {
    const { container, unmount } = render(Sortable, {
      root: {
        ...root,
        columns: [
          {
            id: "first_name",
            accessorFn: (row: Person) => row.name,
            ...column,
          },
        ],
      },
      title,
    })
    const text = container
      .querySelector('[data-slot="column-title"]')!
      .textContent!.trim()
    unmount()
    return text
  }
  expect(titleOf({ meta: { label: "Label" } }, "Title")).toBe("Title")
  expect(titleOf({ meta: { label: "Label" } })).toBe("Label")
  expect(titleOf({})).toBe("First Name")
})

it("the column actions menu sorts, and stays in view while it is in use", async () => {
  const user = userEvent.setup()
  render(Sortable, { root, withActions: true })
  const button = screen.getAllByRole("button", { name: "Column Actions" })[0]!
  expect(button.className).toContain("opacity-0")
  await user.click(button)
  await user.click(await screen.findByRole("menuitem", { name: "Asc" }))
  expect(sorting()).toEqual([{ id: "name", desc: false }])
  expect(button.className).toContain("text-primary")
})
