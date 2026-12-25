import { ref } from "vue"
import { describe, expect, it, vi } from "vitest"
import { screen } from "@testing-library/vue"
import userEvent from "@testing-library/user-event"
import DataTableViewMenu from "@/components/niko-table/components/DataTableViewMenu.vue"
import type { DataTableColumns } from "@/components/niko-table/types"
import {
  captured,
  expectNamedList,
  mountTemplate,
  people,
  type Person,
} from "./helpers"

const columns: DataTableColumns<Person> = [
  { id: "actions", header: "Actions" },
  { accessorKey: "id", header: "Id", enableHiding: false },
  { accessorKey: "name", header: "Name", meta: { label: "Full name" } },
  { accessorKey: "age", header: "Age" },
]
const mountMenu = (
  attrs = "",
  setup: Record<string, unknown> = {},
  slot = "",
) =>
  mountTemplate(
    `<DataTableRoot :data="data" :columns="columns">
       <DataTableViewMenu ${attrs}>${slot}</DataTableViewMenu><Capture />
     </DataTableRoot>`,
    () => ({ data: people(3), columns, ...setup }),
    { DataTableViewMenu },
  )
const open = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole("combobox", { name: "Toggle columns" }))
  await screen.findByPlaceholderText("Search columns...")
}
const options = () =>
  screen.queryAllByRole("option").map(option => option.textContent!.trim())
const option = (name: string) => screen.getByRole("option", { name })
const isOn = (name: string) => option(name).getAttribute("aria-selected")

describe("the view menu", () => {
  it("lists the columns with data that can hide", async () => {
    const user = userEvent.setup()
    mountMenu()
    await open(user)
    expect(options()).toEqual(["Full name", "Age"])
  })

  it("hides and shows a column, and says so", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    mountMenu(`@column-visibility-change="onChange"`, { onChange })
    await open(user)
    expect(isOn("Age")).toBe("true")
    await user.click(option("Age"))
    expect(captured.table.atoms.columnVisibility.get()).toEqual({ age: false })
    expect(isOn("Age")).toBe("false")
    await user.click(option("Age"))
    expect(isOn("Age")).toBe("true")
    expect(onChange.mock.calls).toEqual([
      ["age", false],
      ["age", true],
    ])
  })

  it("keeps a locked column on", async () => {
    const user = userEvent.setup()
    mountMenu(`:locked-column-ids="['id']"`)
    await open(user)
    expect(options()).toEqual(["Id", "Full name", "Age"])
    await user.click(option("Id"))
    expect(isOn("Id")).toBe("true")
    expect(captured.table.getColumn("id")!.getIsVisible()).toBe(true)
  })

  it("tells a screen reader which list the search box drives", async () => {
    mountMenu()
    await open(userEvent.setup())
    expectNamedList(screen.getByPlaceholderText("Search columns..."))
  })

  it("searches its list", async () => {
    const user = userEvent.setup()
    mountMenu()
    await open(user)
    await user.type(screen.getByPlaceholderText("Search columns..."), "full")
    expect(options()).toEqual(["Full name"])
    await user.type(screen.getByPlaceholderText("Search columns..."), "x")
    expect(options()).toEqual([])
    expect(screen.getByText("No columns found.")).toBeTruthy()
  })

  it("shows each row's own check only", async () => {
    const user = userEvent.setup()
    mountMenu()
    await open(user)
    expect(
      option("Age").querySelector('[data-slot="command-shortcut"]'),
    ).toBeTruthy()
  })

  it("has a reset button when someone listens", async () => {
    const user = userEvent.setup()
    const onReset = vi.fn()
    mountMenu(`@reset="onReset" reset-label="Start over"`, { onReset })
    await open(user)
    await user.click(screen.getByRole("button", { name: "Start over" }))
    expect(onReset).toHaveBeenCalledOnce()
  })

  it("has no reset button when no one does", async () => {
    const user = userEvent.setup()
    mountMenu()
    await open(user)
    expect(screen.queryByText("Reset to defaults")).toBeNull()
  })

  it("takes a trigger of your own", async () => {
    const user = userEvent.setup()
    mountMenu("", {}, `<template #trigger><button>Mine</button></template>`)
    await user.click(screen.getByRole("button", { name: "Mine" }))
    await screen.findByPlaceholderText("Search columns...")
    expect(
      screen.queryByRole("combobox", { name: "Toggle columns" }),
    ).toBeNull()
  })

  it("follows new columns", async () => {
    const user = userEvent.setup()
    const shown = ref(columns)
    mountMenu("", { columns: shown })
    shown.value = columns.slice(0, 3)
    await open(user)
    expect(options()).toEqual(["Full name"])
  })
})
