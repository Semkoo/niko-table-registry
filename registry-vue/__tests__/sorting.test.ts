import { h, nextTick } from "vue"
import { describe, expect, it } from "vitest"
import { screen } from "@testing-library/vue"
import userEvent from "@testing-library/user-event"
import DataTableColumnActions from "@/components/niko-table/components/DataTableColumnActions.vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnHideMenu from "@/components/niko-table/components/DataTableColumnHideMenu.vue"
import DataTableColumnHideOptions from "@/components/niko-table/components/DataTableColumnHideOptions.vue"
import DataTableColumnSortMenu from "@/components/niko-table/components/DataTableColumnSortMenu.vue"
import DataTableColumnSortOptions from "@/components/niko-table/components/DataTableColumnSortOptions.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTableSortHint from "@/components/niko-table/components/DataTableSortHint.vue"
import type { DataTableColumns } from "@/components/niko-table/types"
import {
  captured,
  firstCells,
  mountTemplate,
  people,
  type Person,
} from "./helpers"

const sortHeader = () =>
  h(DataTableColumnHeader, null, {
    default: () => [h(DataTableColumnTitle), h(DataTableColumnSortMenu)],
  })
const actionsHeader = () =>
  h(DataTableColumnHeader, null, {
    default: () => [
      h(DataTableColumnTitle),
      h(DataTableColumnActions, null, {
        default: () => [
          h(DataTableColumnSortOptions),
          h(DataTableColumnHideOptions),
        ],
      }),
    ],
  })

const sortable: DataTableColumns<Person> = [
  { accessorKey: "name", header: sortHeader },
  { accessorKey: "age", header: sortHeader, meta: { variant: "number" } },
]

const mountWith = (columns: DataTableColumns<Person>, attrs = "") =>
  mountTemplate(
    `<DataTableRoot :data="data" :columns="columns" ${attrs}>
       <Capture /><DataTableSortHint />
       <DataTable><DataTableHeader /><DataTableBody /></DataTable>
     </DataTableRoot>`,
    () => ({ data: people(12), columns }),
    { DataTableSortHint },
  )

const sorting = () => captured.table.atoms.sorting.get()
const open = async (user: ReturnType<typeof userEvent.setup>, index: number) =>
  user.click(screen.getAllByRole("button", { name: "Sort column" })[index]!)

describe("the sort menu", () => {
  it("sorts both ways and clears", async () => {
    const user = userEvent.setup()
    const { container } = mountWith(sortable)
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
  })

  it("words the choices for the kind of column", async () => {
    const user = userEvent.setup()
    mountWith(sortable)
    await open(user, 1)
    expect(
      await screen.findByRole("menuitem", { name: "Low to High" }),
    ).toBeTruthy()
    expect(screen.queryByRole("menuitem", { name: "Clear Sort" })).toBeNull()
  })

  it.each([
    [
      "a click",
      (user: ReturnType<typeof userEvent.setup>, item: Element) =>
        user.click(item),
    ],
    [
      "Enter",
      async (user: ReturnType<typeof userEvent.setup>, item: Element) => {
        ;(item as HTMLElement).focus()
        await user.keyboard("{Enter}")
      },
    ],
  ])("adds a second column with Shift and %s", async (_, choose) => {
    const user = userEvent.setup()
    mountWith(sortable)
    captured.table.setSorting([{ id: "name", desc: false }])
    await nextTick()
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
    mountWith([
      { accessorKey: "name", header: sortHeader, enableSorting: false },
    ])
    expect(screen.queryByRole("button", { name: "Sort column" })).toBeNull()
    expect(screen.getByText("Name")).toBeTruthy()
  })
})

describe("DataTableSortHint", () => {
  it("explains Shift, unless multi-sort is off", () => {
    mountWith(sortable)
    expect(screen.getByText(/to sort by more than one column/)).toBeTruthy()
    const { container } = mountWith(
      sortable,
      `:config="{ enableMultiSort: false }"`,
    )
    expect(container.textContent).not.toContain("Shift")
  })
})

describe("the column title", () => {
  const titleOf = (
    column: DataTableColumns<Person>[number],
    title?: string,
  ) => {
    const { container, unmount } = mountWith([
      {
        ...column,
        header: () => h(DataTableColumnTitle, { title }),
      } as typeof column,
    ])
    const text = container
      .querySelector('[data-slot="column-title"]')!
      .textContent!.trim()
    unmount()
    return text
  }

  it("is the title, else the label, else the id in words", () => {
    const column = { id: "first_name", accessorFn: (row: Person) => row.name }
    expect(titleOf({ ...column, meta: { label: "Label" } }, "Title")).toBe(
      "Title",
    )
    expect(titleOf({ ...column, meta: { label: "Label" } })).toBe("Label")
    expect(titleOf(column)).toBe("First Name")
  })
})

describe("the column actions menu", () => {
  it("sorts and hides from one menu", async () => {
    const user = userEvent.setup()
    const { container } = mountWith([
      { accessorKey: "name", header: actionsHeader },
      { accessorKey: "age", header: "Age" },
    ])
    const button = screen.getByRole("button", { name: "Column Actions" })
    expect(button.className).toContain("opacity-0")
    await user.click(button)
    await user.click(await screen.findByRole("menuitem", { name: "Asc" }))
    expect(button.className).toContain("text-primary")

    await user.click(button)
    await user.click(
      await screen.findByRole("menuitem", { name: "Hide Column" }),
    )
    expect(container.querySelectorAll("th")).toHaveLength(1)
  })

  it("has no hide item for a column that must stay", async () => {
    const user = userEvent.setup()
    mountWith([
      { accessorKey: "name", header: actionsHeader, enableHiding: false },
    ])
    await user.click(screen.getByRole("button", { name: "Column Actions" }))
    await screen.findByRole("menuitem", { name: "Asc" })
    expect(screen.queryByRole("menuitem", { name: "Hide Column" })).toBeNull()
  })
})

describe("the hide menu", () => {
  it("hides its column", async () => {
    const user = userEvent.setup()
    const { container } = mountWith([
      { accessorKey: "name", header: () => h(DataTableColumnHideMenu) },
      { accessorKey: "age", header: "Age" },
    ])
    await user.click(screen.getByRole("button", { name: "Hide column" }))
    await user.click(
      await screen.findByRole("menuitem", { name: "Hide Column" }),
    )
    expect(container.querySelectorAll("th")).toHaveLength(1)
  })
})
