/** The sort menu: add, change, remove and reset sorts. Drags: the browser test. */
import { nextTick, ref } from "vue"
import { describe, expect, it, vi } from "vitest"
import { screen, waitFor, within } from "@testing-library/vue"
import userEvent from "@testing-library/user-event"
import type { SortingState } from "@tanstack/vue-table"
import DataTableSortMenu from "@/components/niko-table/components/DataTableSortMenu.vue"
import { expectNamedList, mountTemplate } from "./helpers"

const NAME = { id: "name", desc: false }
const CITY = { id: "city", desc: true }

function setup(sorting: SortingState = [NAME, CITY], attrs = "") {
  const model = ref(sorting)
  const onSortingChange = vi.fn()
  mountTemplate(
    `<DataTableRoot v-model:sorting="model" :data="rows" :columns="columns" ${attrs}>
       <DataTableSortMenu @sorting-change="onSortingChange" />
     </DataTableRoot>`,
    () => ({
      model,
      onSortingChange,
      rows: [{ id: "1", name: "Alice", city: "Oslo", age: 30, note: "" }],
      columns: [
        { accessorKey: "name", meta: { label: "Name" } },
        { accessorKey: "city", meta: { label: "City" } },
        { accessorKey: "age", meta: { label: "Age", variant: "number" } },
        { accessorKey: "note", enableSorting: false },
      ],
    }),
    { DataTableSortMenu },
  )
  return { user: userEvent.setup(), model, onSortingChange }
}
const trigger = () => screen.getByRole("button", { name: /^Sort/ })
const items = () => screen.queryAllByRole("listitem")
const button = (name: string) => screen.getByRole("button", { name })

describe("sort menu", () => {
  it("lists the sorts, with a name on every control", async () => {
    const { user } = setup()
    expect(trigger().textContent).toMatch(/Sort\s*2/)
    await user.click(trigger())
    await screen.findByRole("dialog", { name: /^Sort/ })
    const list = screen.getByRole("list")
    expect(items()).toHaveLength(2)
    for (const item of items()) expect(item.parentElement).toBe(list)
    for (const name of ["Remove Name sort", "Reorder City sort", "City"])
      expect(button(name)).toBeTruthy()
    expect(
      screen.getByRole("combobox", { name: "Name direction" }).textContent,
    ).toContain("Asc")
    expect(document.querySelector("button button")).toBeNull()
  })

  it("adds the first free column, then has none left", async () => {
    const { user, model, onSortingChange } = setup()
    await user.click(trigger())
    await user.click(button("Add sort"))
    expect(model.value).toEqual([NAME, CITY, { id: "age", desc: false }])
    expect(onSortingChange).toHaveBeenLastCalledWith(model.value)
    expect(button("Add sort")).toHaveProperty("disabled", true)
  })

  it("changes a field in place, and focus stays on it", async () => {
    const { user, model } = setup()
    await user.click(trigger())
    await user.click(button("Name"))
    expectNamedList(await screen.findByRole("combobox", { name: /fields/ }))
    expect(screen.getAllByRole("option").map(o => o.textContent)).toEqual([
      "Age",
    ])
    await user.click(screen.getByRole("option", { name: "Age" }))
    expect(model.value).toEqual([{ id: "age", desc: false }, CITY])
    await waitFor(() => expect(document.activeElement).toBe(button("Age")))
  })

  it("changes the direction", async () => {
    const { user, model } = setup()
    await user.click(trigger())
    screen.getByRole("combobox", { name: "Name direction" }).focus()
    await user.keyboard("{Enter}")
    const list = await screen.findByRole("listbox", { name: "Name direction" })
    within(list).getByRole("option", { name: "Desc" }).focus()
    await user.keyboard("{Enter}")
    expect(model.value).toEqual([{ id: "name", desc: true }, CITY])
  })

  it.each(["button", "key"])("removes a sort by %s", async how => {
    const { user, model } = setup()
    await user.click(trigger())
    if (how === "button") await user.click(button("Remove Name sort"))
    else {
      items()[0]!.focus()
      await user.keyboard("{Delete}")
    }
    expect(model.value).toEqual([CITY])
    await waitFor(() => expect(document.activeElement).toBe(button("Add sort")))
  })

  it("resets to the initial sorting", async () => {
    const { user, model } = setup([NAME, CITY])
    await user.click(trigger())
    await user.click(button("Remove City sort"))
    await user.click(button("Reset sorting"))
    expect(model.value).toEqual([])
    await nextTick()
    expect(screen.getByText("No sorting applied")).toBeTruthy()
    expect(screen.queryByText("Reset sorting")).toBeNull()
  })

  it("S opens and closes it, Shift+S and Backspace reset", async () => {
    const { user, model } = setup()
    await user.keyboard("s")
    expect(await screen.findByRole("dialog")).toBeTruthy()
    await user.keyboard("s")
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    await user.keyboard("{Shift>}S{/Shift}")
    expect(model.value).toEqual([])
    model.value = [NAME]
    await nextTick()
    trigger().focus()
    await user.keyboard("{Backspace}")
    expect(model.value).toEqual([])
  })

  it("offers one sort only where several are off", async () => {
    const { user } = setup([NAME], ':config="{ enableMultiSort: false }"')
    await user.click(trigger())
    expect(await screen.findByText("Reset sorting")).toBeTruthy()
    expect(screen.queryByText("Add sort")).toBeNull()
  })
})
