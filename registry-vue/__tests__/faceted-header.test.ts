import { h } from "vue"
import { describe, expect, it } from "vitest"
import { screen, waitFor } from "@testing-library/vue"
import userEvent from "@testing-library/user-event"
import DataTableColumnActions from "@/components/niko-table/components/DataTableColumnActions.vue"
import DataTableColumnFacetedFilterMenu from "@/components/niko-table/components/DataTableColumnFacetedFilterMenu.vue"
import DataTableColumnFacetedFilterOptions from "@/components/niko-table/components/DataTableColumnFacetedFilterOptions.vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnSortOptions from "@/components/niko-table/components/DataTableColumnSortOptions.vue"
import { captured, firstCells, mountTemplate, type Person } from "./helpers"

const data: Person[] = ["Ann", "Bob", "Bob"].map((name, i) => ({
  id: `${i}`,
  name,
  age: 30 + i,
}))
const mountHeader = (header: () => unknown) =>
  mountTemplate(
    `<DataTableRoot :data="data" :columns="columns">
       <Capture />
       <DataTable><DataTableHeader /><DataTableBody /></DataTable>
     </DataTableRoot>`,
    () => ({
      data,
      columns: [
        {
          accessorKey: "name",
          header: () => h(DataTableColumnHeader, null, { default: header }),
        },
      ],
    }),
  )
const options = () =>
  screen.queryAllByRole("option").map(option => option.textContent!.trim())
const openMenu = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole("button", { name: "Filter column" }))
  await screen.findByPlaceholderText("Name")
}

describe("the header's filter menu", () => {
  it("filters its column", async () => {
    const user = userEvent.setup()
    const { container } = mountHeader(() =>
      h(DataTableColumnFacetedFilterMenu, { multiple: true }),
    )
    await openMenu(user)
    expect(options()).toEqual(["Ann1", "Bob2"])
    await user.click(screen.getByRole("option", { name: /Bob/ }))
    expect(firstCells(container)).toHaveLength(2)
    // Picking one does not take the others away.
    expect(options().slice(0, 2)).toEqual(["Ann1", "Bob2"])
  })

  it("hides options of yours with no rows, unless selected", async () => {
    const user = userEvent.setup()
    mountHeader(() =>
      h(DataTableColumnFacetedFilterMenu, {
        multiple: true,
        options: [
          { value: "Ann", label: "Ann" },
          { value: "Cat", label: "Cat" },
          { value: "Dan", label: "Dan", count: 4 },
        ],
      }),
    )
    await openMenu(user)
    expect(options()).toEqual(["Ann1", "Dan4"])
    captured.table.getColumn("name")!.setFilterValue(["Cat"])
    await waitFor(() =>
      expect(options()).toEqual(["Ann1", "Cat0", "Dan4", "Clear filters"]),
    )
  })
})

describe("filter options in the actions menu", () => {
  const actions = () =>
    h(DataTableColumnActions, null, {
      default: () => [
        h(DataTableColumnSortOptions),
        h(DataTableColumnFacetedFilterOptions),
      ],
    })

  it("filter from the menu, and typing stays in the box", async () => {
    const user = userEvent.setup()
    const { container } = mountHeader(actions)
    await user.click(screen.getByRole("button", { name: "Column Actions" }))
    const box = await screen.findByPlaceholderText("Name")
    expect(screen.getByText("Column Multi Select")).toBeTruthy()
    await user.click(box)
    await user.keyboard("bo")
    expect((box as HTMLInputElement).value).toBe("bo")
    expect(document.activeElement).toBe(box)
    expect(options()).toEqual(["Bob2"])
    await user.keyboard("{ArrowDown}{Enter}")
    expect(firstCells(container)).toHaveLength(2)
  })

  it("Tab goes on to the menu's other choices", async () => {
    const user = userEvent.setup()
    mountHeader(actions)
    await user.click(screen.getByRole("button", { name: "Column Actions" }))
    await user.click(await screen.findByPlaceholderText("Name"))
    await user.keyboard("{Tab}")
    expect(document.activeElement).toBe(
      screen.getByRole("menuitem", { name: "Asc" }),
    )
  })
})
