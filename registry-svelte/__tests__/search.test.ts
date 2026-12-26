/**
 * The search box shows a letter before the table searches for it, and a letter
 * typed while an earlier search arrives is not lost.
 */
import { fireEvent, render, screen } from "@testing-library/svelte"
import { tick, type ComponentProps } from "svelte"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  FILTER_OPERATORS,
  FILTER_VARIANTS,
} from "#lib/components/niko-table/lib/constants.js"
import Search from "./fixtures/Search.svelte"
import { captured, columns, firstCells, type Person } from "./helpers"

const data: Person[] = ["Ada", "Abe", "Bob"].map((name, i) => ({
  id: name,
  name,
  age: 30 + i,
}))

const mount = (props: ComponentProps<typeof Search> = {}) =>
  render(Search, { data, ...props })
const box = () => screen.getByLabelText<HTMLInputElement>("Search table")
const rows = () => firstCells(document.body).join()
const type = (value: string) => fireEvent.input(box(), { target: { value } })
const wait = async (ms: number) => {
  vi.advanceTimersByTime(ms)
  await tick()
  await tick()
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe("the search box", () => {
  it("shows the letter first, then searches", async () => {
    mount()
    await type("a")
    expect(box().value).toBe("a")
    expect(rows()).toBe("Ada,Abe,Bob")
    await wait(0)
    expect(rows()).toBe("Ada,Abe")
    expect(box().value).toBe("a")
  })

  it("searches once, debounceMs after the last letter", async () => {
    const onValueChange = vi.fn()
    mount({ box: { debounceMs: 300, onValueChange } })
    await type("a")
    await wait(200)
    await type("ab")
    await wait(299)
    expect(rows()).toBe("Ada,Abe,Bob")
    await wait(1)
    expect(rows()).toBe("Abe")
    expect(onValueChange.mock.calls).toEqual([["ab"]])
  })

  it("keeps a letter typed while the last search arrives", async () => {
    mount({ box: { debounceMs: 300 } })
    await type("a")
    vi.advanceTimersByTime(300)
    void type("ad")
    await wait(0)
    expect(box().value).toBe("ad")
    await wait(300)
    expect(rows()).toBe("Ada")
  })

  it("shows a search set elsewhere, and drops the one waiting", async () => {
    mount({ box: { debounceMs: 300 } })
    await type("a")
    captured.table.setGlobalFilter("bob")
    await wait(0)
    expect(box().value).toBe("bob")
    await wait(300)
    expect(rows()).toBe("Bob")
  })

  it("clears at once, whatever is waiting", async () => {
    mount({ box: { debounceMs: 300 } })
    await type("a")
    await wait(300)
    await type("ab")
    await fireEvent.click(screen.getByRole("button", { name: "Clear search" }))
    expect(rows()).toBe("Ada,Abe,Bob")
    expect(box().value).toBe("")
    await wait(300)
    expect(rows()).toBe("Ada,Abe,Bob")
    expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull()
  })

  it("does nothing after it is gone", async () => {
    const onValueChange = vi.fn()
    const { unmount } = mount({ box: { onValueChange } })
    await type("a")
    unmount()
    await wait(0)
    expect(onValueChange).not.toHaveBeenCalled()
    expect(captured.table.atoms.globalFilter.get()).toBe("")
  })

  it("keeps OR rules next to the search, and without it", async () => {
    mount()
    const rules = {
      joinOperator: "or",
      filters: ["Ada", "Bob"].map(value => ({
        id: "name",
        filterId: value,
        value,
        variant: FILTER_VARIANTS.TEXT,
        operator: FILTER_OPERATORS.ILIKE,
      })),
    }
    captured.table.setGlobalFilter(rules)
    await wait(0)
    expect(rows()).toBe("Ada,Bob")
    await type("bob")
    await wait(0)
    expect(rows()).toBe("Bob")
    await type("")
    await wait(0)
    expect(rows()).toBe("Ada,Bob")
  })

  it("reads a column with no filter only when enableGlobalFilter is true", async () => {
    const noFilter = (extra = {}) =>
      columns.map((column, i) => ({
        ...column,
        enableColumnFilter: false,
        ...(i === 0 && extra),
      }))
    const { rerender } = mount({ columns: noFilter() })
    const found = async (text: string) => {
      await type(text)
      await wait(0)
      return rows()
    }
    expect(await found("ada")).toBe("")
    await rerender({ columns: noFilter({ enableGlobalFilter: true }) })
    expect(await found("ada")).toBe("Ada")
    expect(await found("31")).toBe("") // an age
  })

  it("says when results are loading", () => {
    mount({ box: { isSearching: true } })
    expect(screen.getByText("Searching").getAttribute("role")).toBe("status")
  })

  it("starts with the table's own search, and tells nobody", async () => {
    const onValueChange = vi.fn()
    mount({ initialSearch: "bob", box: { onValueChange } })
    await wait(0)
    expect(box().value).toBe("bob")
    expect(rows()).toBe("Bob")
    expect(onValueChange).not.toHaveBeenCalled()
  })
})

describe("bind:value", () => {
  it("starts from its owner, follows it, and tells it", async () => {
    const { component } = mount({ hold: "page", start: "bob" })
    await wait(0)
    expect(rows()).toBe("Bob")
    expect(box().value).toBe("bob")

    component.page.search = "abe"
    await wait(0)
    expect(rows()).toBe("Abe")
    expect(box().value).toBe("abe")

    await type("ada")
    await wait(0)
    expect(component.page.search).toBe("ada")

    // A reset button changes the table, not the box.
    captured.table.setGlobalFilter("")
    await wait(0)
    expect(component.page.search).toBe("")
    expect(box().value).toBe("")
  })

  it("drops a waiting search when its owner sets one", async () => {
    const { component } = mount({
      hold: "page",
      start: "",
      box: { debounceMs: 300 },
    })
    await type("a")
    component.page.search = "bob"
    await tick()
    await wait(300)
    expect(rows()).toBe("Bob")
    expect(component.page.search).toBe("bob")
  })

  it("shows what its owner keeps", async () => {
    const { component } = mount({ hold: "short", start: "" })
    for (const text of ["A", "Ad", "Ada", "Ada ", "Ada x"]) {
      await type(text)
      await wait(0)
    }
    expect([
      component.page.search,
      box().value,
      captured.table.atoms.globalFilter.get(),
    ]).toEqual(["Ada", "Ada", "Ada"])
  })

  it("set to undefined clears the search", async () => {
    const { component } = mount({ hold: "page", start: "bob" })
    await wait(0)
    expect(rows()).toBe("Bob")
    component.page.search = undefined
    await wait(0)
    expect(rows()).toBe("Ada,Abe,Bob")
    expect(box().value).toBe("")
  })

  it("an unbound box keeps its search when a spread on it changes", async () => {
    const { rerender } = mount({ box: { placeholder: "Find" } })
    await type("bob")
    await wait(0)
    await rerender({ box: { placeholder: "Look" } })
    await wait(0)
    expect(box().placeholder).toBe("Look")
    expect(rows()).toBe("Bob")
    expect(box().value).toBe("bob")
  })
})
