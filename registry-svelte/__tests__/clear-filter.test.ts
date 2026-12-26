import { render, screen } from "@testing-library/svelte"
import userEvent from "@testing-library/user-event"
import { tick, type ComponentProps } from "svelte"
import { describe, expect, it } from "vitest"
import ClearFilter from "./fixtures/ClearFilter.svelte"
import { captured } from "./helpers"

const mount = (props: ComponentProps<typeof ClearFilter> = {}) =>
  render(ClearFilter, props)
const reset = () => screen.queryByRole("button", { name: "Reset" })
const filters = () => captured.table.atoms.columnFilters.get()

describe("the reset button", () => {
  it("shows only when there is something to reset", async () => {
    mount()
    expect(reset()).toBeNull()
    captured.table.setColumnFilters([{ id: "name", value: "1" }])
    expect(await screen.findByRole("button", { name: "Reset" })).toBeTruthy()
  })

  it.each([" ", "   ", "\t"])("ignores a search of only spaces", blank => {
    mount({ initialState: { globalFilter: blank } })
    expect(reset()).toBeNull()
  })

  it("clears the search, the filters and the sort", async () => {
    mount()
    captured.table.setGlobalFilter(" 1 ")
    captured.table.setColumnFilters([{ id: "name", value: "1" }])
    captured.table.setSorting([{ id: "name", desc: true }])
    await userEvent.click(await screen.findByRole("button", { name: "Reset" }))
    expect(captured.table.atoms.globalFilter.get()).toBe("")
    expect(filters()).toEqual([])
    expect(captured.table.atoms.sorting.get()).toEqual([])
    expect(reset()).toBeNull()
  })

  it("does not show for the sort and filters the table starts with", async () => {
    const sorting = [{ id: "name", desc: true }]
    mount({
      initialState: { sorting, columnFilters: [{ id: "name", value: "1" }] },
    })
    expect(reset()).toBeNull()
    captured.table.setSorting([])
    await userEvent.click(await screen.findByRole("button", { name: "Reset" }))
    expect(captured.table.atoms.sorting.get()).toEqual(sorting)
    expect(reset()).toBeNull()
  })

  it("leaves out what is turned off", async () => {
    mount({ button: { enableResetSorting: false } })
    captured.table.setSorting([{ id: "name", desc: true }])
    await tick()
    expect(reset()).toBeNull()
  })

  it("neither shows for nor clears an excluded column", async () => {
    const tab = { id: "age", value: "past" }
    mount({
      initialState: { columnFilters: [tab] },
      button: { excludeColumnIds: ["age"] },
    })
    expect(reset()).toBeNull()
    captured.table.setColumnFilters([tab, { id: "name", value: "1" }])
    await userEvent.click(await screen.findByRole("button", { name: "Reset" }))
    expect(filters()).toEqual([tab])
  })
})
