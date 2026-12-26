import type { PaginationState } from "@tanstack/svelte-table"
import { fireEvent, render } from "@testing-library/svelte"
import userEvent from "@testing-library/user-event"
import { tick } from "svelte"
import { describe, expect, it, vi } from "vitest"
import Held from "./fixtures/Held.svelte"
import Listens from "./fixtures/Listens.svelte"
import Paged from "./fixtures/Paged.svelte"
import SlowPages, { server } from "./fixtures/SlowPages.svelte"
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
    // There is no page 4 to name.
    expect(button(/^Go to next page$/)).toBeTruthy()
    expect(button(/^Go to previous page, page 2$/)).toBeTruthy()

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
      expect(getByRole("button", { name }).ariaDisabled).toBe("true")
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

// jsdom leaves the focus on a disabled button, and a browser does not. So these
// look at `disabled` too.
describe("DataTablePagination, while a page is on its way", () => {
  async function open(start = 0) {
    const user = userEvent.setup()
    const view = render(SlowPages, { start })
    const next = view.getByRole("button", { name: /next page/ })
    const previous = view.getByRole("button", { name: /previous page/ })
    const pages = () => server.asked.map(({ pageIndex }) => pageIndex)
    const answer = async () => {
      server.answer()
      await tick()
    }
    await tick()
    await answer()
    return { ...view, user, next, previous, pages, answer }
  }
  const hasFocus = (element: HTMLElement) =>
    document.activeElement === element && !element.matches(":disabled")

  it.each(["click", "Enter"])("keeps the focus on Next after %s", async by => {
    const { user, next, pages, answer, getByText } = await open()
    const press = async () => {
      if (by === "click") return user.click(next)
      next.focus()
      await user.keyboard("{Enter}")
    }
    await press()
    expect(hasFocus(next)).toBe(true)
    expect(next.ariaDisabled).toBe("true")

    // Not here yet: a second press asks nothing.
    await press()
    expect(pages()).toEqual([0, 1])

    await answer()
    expect(hasFocus(next)).toBe(true)
    expect(next.ariaDisabled).not.toBe("true")
    await press()
    expect(pages()).toEqual([0, 1, 2])

    // The last page: nothing to go to, and the focus stays until one leaves.
    await answer()
    expect(getByText("21-25 of 25 items")).toBeTruthy()
    expect(hasFocus(next)).toBe(true)
    expect(next.ariaDisabled).toBe("true")
    await press()
    expect(pages()).toEqual([0, 1, 2])
    await user.tab({ shift: true })
    expect(next.matches(":disabled")).toBe(true)
  })

  it.each(["click", "Enter"])(
    "keeps the focus on Previous after %s, also on the first page",
    async by => {
      const { user, previous, pages, answer } = await open(1)
      const press = async () => {
        if (by === "click") return user.click(previous)
        previous.focus()
        await user.keyboard("{Enter}")
      }
      await press()
      await press()
      expect(hasFocus(previous)).toBe(true)
      await answer()
      expect(hasFocus(previous)).toBe(true)
      expect(previous.ariaDisabled).toBe("true")
      await press()
      expect(pages()).toEqual([1, 0])
      await user.tab({ shift: true })
      expect(previous.matches(":disabled")).toBe(true)
    },
  )

  it("holds the focus while the window is in the background", async () => {
    const { user, next } = await open(1)
    await user.click(next)
    // The browser keeps the active element then, and only says `blur`.
    await fireEvent.blur(next)
    expect(hasFocus(next)).toBe(true)
  })

  it("keeps the focus in the page number, and waits with the next one", async () => {
    const { user, pages, answer, getByRole } = await open()
    const input = getByRole("spinbutton") as HTMLInputElement
    await user.clear(input)
    await user.type(input, "3{Enter}")
    expect(pages()).toEqual([0, 2])
    expect(hasFocus(input)).toBe(true)
    expect(input.ariaDisabled).toBe("true")

    await user.type(input, "1{Enter}")
    expect(pages()).toEqual([0, 2])
    expect(input.value).toBe("3")

    await answer()
    expect(hasFocus(input)).toBe(true)
    await user.clear(input)
    await user.type(input, "1{Enter}")
    expect(pages()).toEqual([0, 2, 0])
  })

  it("does not go to a page on the Enter that confirms its digits", async () => {
    const { user, pages, getByRole } = await open()
    const input = getByRole("spinbutton")
    await user.clear(input)
    await user.type(input, "3")
    await fireEvent.keyDown(input, { key: "Enter", isComposing: true })
    await fireEvent.keyDown(input, { key: "Enter", keyCode: 229 })
    expect(pages()).toEqual([0])
    await user.type(input, "{Enter}")
    expect(pages()).toEqual([0, 2])
  })

  it("does not open the page sizes, and keeps their focus", async () => {
    const { user, next, pages, answer, getByRole, queryByRole } = await open()
    const size = getByRole("combobox")
    await user.click(next)
    size.focus()
    expect(size.ariaDisabled).toBe("true")
    await user.keyboard("{Enter}")
    expect(queryByRole("listbox")).toBeNull()
    await user.click(size)
    expect(queryByRole("listbox")).toBeNull()
    // Bits UI picks the size one types, without opening the list.
    await user.keyboard("25")
    expect(pages()).toEqual([0, 1])
    expect(hasFocus(size)).toBe(true)

    await answer()
    await user.keyboard("{Enter}")
    await user.keyboard("{ArrowDown}{Enter}")
    expect(server.asked.at(-1)).toEqual({ pageIndex: 0, pageSize: 25 })
    expect(hasFocus(size)).toBe(true)
  })
})
