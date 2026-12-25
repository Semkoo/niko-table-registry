import type { PaginationState } from "@tanstack/svelte-table"
import { fireEvent, render } from "@testing-library/svelte"
import userEvent from "@testing-library/user-event"
import { tick } from "svelte"
import { describe, expect, it, vi } from "vitest"
import Held from "./fixtures/Held.svelte"
import Listens from "./fixtures/Listens.svelte"
import Paged from "./fixtures/Paged.svelte"
import TwoPaged from "./fixtures/TwoPaged.svelte"
import { captured, columns, firstCells, people } from "./helpers"
import { box } from "./state.svelte"

const root = { data: people(25), columns }
const pageOf = () => captured.table.atoms.pagination.get()

describe("DataTablePagination", () => {
  it("shows the range and moves both ways", async () => {
    const onNextPage = vi.fn()
    const { container, getByRole, getByText } = render(Paged, {
      root,
      bar: { onNextPage },
    })
    expect(getByText("1-10 of 25 items")).toBeTruthy()
    expect(getByText("of 3 pages")).toBeTruthy()
    const button = (name: RegExp) =>
      getByRole("button", { name }) as HTMLButtonElement
    expect(button(/previous page/).disabled).toBe(true)

    await fireEvent.click(button(/next page/))
    expect(onNextPage).toHaveBeenCalledWith(1)
    await fireEvent.click(button(/next page/))
    expect(getByText("21-25 of 25 items")).toBeTruthy()
    expect(firstCells(container)).toHaveLength(5)
    expect(button(/next page/).disabled).toBe(true)

    await fireEvent.click(button(/previous page/))
    expect(getByText("11-20 of 25 items")).toBeTruthy()
  })

  it("goes to a typed page, and drops one that does not exist", async () => {
    const user = userEvent.setup()
    const { getByLabelText, getByText } = render(Paged, { root })
    const input = getByLabelText(/^Page \d+ of/) as HTMLInputElement
    await user.clear(input)
    await user.type(input, "3{Enter}")
    expect(getByText("21-25 of 25 items")).toBeTruthy()

    await user.clear(input)
    await user.type(input, "9")
    await user.tab()
    expect(getByText("21-25 of 25 items")).toBeTruthy()
    expect(input.value).toBe("3")
  })

  it("draws a page size that is given twice once", async () => {
    const user = userEvent.setup()
    const bar = { pageSizeOptions: [10, 25, 10] }
    const { getByRole, findAllByRole } = render(Paged, { root, bar })
    getByRole("combobox").focus()
    await user.keyboard("{Enter}")
    expect(await findAllByRole("option")).toHaveLength(2)
  })

  it("keeps the first row in view when the page size changes", async () => {
    const user = userEvent.setup()
    const onPageSizeChange = vi.fn()
    const { getByRole, findByRole, getByText } = render(Paged, {
      root,
      bar: { pageSizeOptions: [5, 10], onPageSizeChange },
    })
    captured.table.setPageIndex(2)
    await tick()
    getByRole("combobox", { name: "Items per page" }).focus()
    await user.keyboard("{Enter}")
    await findByRole("option", { name: "5" })
    getByRole("listbox", { name: "Select page size" })
    await user.keyboard("{ArrowUp}{Enter}")
    expect(getByText("21-25 of 25 items")).toBeTruthy()
    expect(pageOf()).toEqual({ pageIndex: 4, pageSize: 5 })
    expect(onPageSizeChange).toHaveBeenCalledWith(5, 4)
  })

  it("falls back to the last page when rows go away", async () => {
    const { getByText, rerender } = render(Paged, { root })
    captured.table.setPageIndex(2)
    await tick()
    await rerender({ root: { data: people(12), columns } })
    expect(getByText("11-12 of 12 items")).toBeTruthy()
  })

  it("does not name a page past the last one when nothing is found", async () => {
    const { getByRole, getByText, rerender } = render(Paged, { root })
    captured.table.setPageIndex(1)
    await tick()
    await rerender({ root: { data: [], columns } })
    expect((getByRole("spinbutton") as HTMLInputElement).value).toBe("1")
    expect(getByText("of 1 pages")).toBeTruthy()
  })

  it("asks a page that holds the number once, not in a loop", async () => {
    const decide = vi.fn(() => undefined)
    render(Held, { start: { pageIndex: 9, pageSize: 10 }, decide })
    for (let i = 0; i < 20; i++) await tick()
    expect(decide).toHaveBeenCalledTimes(1)
  })

  it("marks the size the table has when a page refuses another", async () => {
    const user = userEvent.setup()
    const { findByRole, getByRole } = render(Held, { decide: () => undefined })
    const open = () => {
      getByRole("combobox", { name: "Items per page" }).focus()
      return user.keyboard("{Enter}")
    }
    await open()
    await findByRole("option", { name: "10", selected: true })
    await user.keyboard("{ArrowDown}{Enter}")
    await open()
    await findByRole("option", { name: "10", selected: true })
  })

  it("counts rows that arrive later", async () => {
    const data = box(people(0))
    const { getByText } = render(Paged, {
      root: {
        get data() {
          return data.value
        },
        columns,
      },
    })
    expect(getByText("0 items")).toBeTruthy()
    data.value.push(...people(11))
    await tick()
    expect(getByText("1-10 of 11 items")).toBeTruthy()
    expect(getByText("of 2 pages")).toBeTruthy()
  })

  it("holds still while fetching, and counts for a server", () => {
    const { getByRole, getByText } = render(Paged, {
      root: { ...root, config: { manualPagination: true, pageCount: 10 } },
      bar: { isFetching: true, totalCount: 95 },
    })
    expect(getByText("1-10 of 95 items")).toBeTruthy()
    for (const name of [/previous page/, /next page/]) {
      expect(
        (getByRole("button", { name }) as HTMLButtonElement).disabled,
      ).toBe(true)
    }
  })

  it("starts at a page size that is one of the options, and shows it", () => {
    const first = render(Paged, { root, bar: { pageSizeOptions: [5, 20] } })
    expect(pageOf().pageSize).toBe(5)
    expect(first.getByText("1-5 of 25 items")).toBeTruthy()
    expect(firstCells(first.container)).toHaveLength(5)
    first.unmount()
    const second = render(Paged, {
      root,
      bar: { defaultPageSize: 20, pageSizeOptions: [5, 20] },
    })
    expect(pageOf().pageSize).toBe(20)
    expect(firstCells(second.container)).toHaveLength(20)
  })

  it("a change made while a piece is set up shows, and no listener hears undefined", () => {
    const heard: PaginationState[] = []
    const { container } = render(Listens, { heard })
    expect(firstCells(container)).toHaveLength(5)
    expect(heard.length).toBeGreaterThan(0)
    expect(heard).not.toContain(undefined)
    expect(heard.at(-1)).toEqual({ pageIndex: 0, pageSize: 5 })
  })

  it("gives the page size button the focus when clicked, as Safari does not", async () => {
    const { getByRole } = render(Paged, { root })
    const button = getByRole("combobox")
    const wentOn = await fireEvent.mouseDown(button)
    expect(document.activeElement).toBe(button)
    // Safari would take the focus away again.
    expect(wentOn).toBe(false)
  })

  it("shares no id between two tables on a page", () => {
    const { container } = render(TwoPaged)
    const ids = [...container.querySelectorAll("[id]")].map(el => el.id)
    expect(ids.length).toBeGreaterThan(2)
    expect(new Set(ids).size).toBe(ids.length)
    for (const label of container.querySelectorAll("label")) {
      expect(container.querySelector(`#${CSS.escape(label.htmlFor)}`)).toBe(
        label.parentElement!.querySelector("input"),
      )
    }
  })
})
