import { describe, expect, it } from "vitest"
import { nextTick } from "vue"
import { screen } from "@testing-library/vue"
import userEvent from "@testing-library/user-event"
import DataTableClearFilter from "@/components/niko-table/components/DataTableClearFilter.vue"
import { captured, columns, mountTemplate, people } from "./helpers"

const mountWith = (initialState: Record<string, unknown>, attrs = "") =>
  mountTemplate(
    `<DataTableRoot :data="data" :columns="columns" :initial-state="initialState">
       <DataTableClearFilter ${attrs} /><Capture />
     </DataTableRoot>`,
    () => ({ data: people(5), columns, initialState }),
    { DataTableClearFilter },
  )
const reset = () => screen.queryByRole("button", { name: "Reset" })
const filters = () => captured.table.atoms.columnFilters.get()

describe("the reset button", () => {
  it("shows only when there is something to reset", async () => {
    const { container } = mountWith({})
    expect(container.querySelector("button")).toBeNull()
    captured.table.setColumnFilters([{ id: "name", value: "1" }])
    expect(await screen.findByRole("button", { name: "Reset" })).toBeTruthy()
  })

  it.each([" ", "   ", "\t"])("ignores a search of only spaces", blank => {
    mountWith({ globalFilter: blank })
    expect(reset()).toBeNull()
  })

  it("clears the search, the filters and the sort", async () => {
    mountWith({})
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
    mountWith({ sorting, columnFilters: [{ id: "name", value: "1" }] })
    expect(reset()).toBeNull()
    captured.table.setSorting([])
    await userEvent.click(await screen.findByRole("button", { name: "Reset" }))
    expect(captured.table.atoms.sorting.get()).toEqual(sorting)
    expect(reset()).toBeNull()
  })

  it("leaves out what is turned off", async () => {
    mountWith({}, `:enable-reset-sorting="false"`)
    captured.table.setSorting([{ id: "name", desc: true }])
    await nextTick()
    expect(reset()).toBeNull()
  })

  it("neither shows for nor clears an excluded column", async () => {
    const tab = { id: "age", value: "past" }
    mountWith({ columnFilters: [tab] }, `:exclude-column-ids="['age']"`)
    expect(reset()).toBeNull()
    captured.table.setColumnFilters([tab, { id: "name", value: "1" }])
    await userEvent.click(await screen.findByRole("button", { name: "Reset" }))
    expect(filters()).toEqual([tab])
  })
})
