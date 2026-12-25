import { render, screen, waitFor } from "@testing-library/svelte"
import userEvent from "@testing-library/user-event"
import { tick, type ComponentProps } from "svelte"
import { describe, expect, it, vi } from "vitest"
import type { DataTableColumns } from "#lib/components/niko-table/types.js"
import ViewMenu from "./fixtures/ViewMenu.svelte"
import {
  captured,
  cellsOf,
  expectFocusOnPress,
  expectNamedList,
  people,
  scrollsOnOpen,
  type Person,
} from "./helpers"

const columns: DataTableColumns<Person> = [
  { id: "actions", header: "Actions" },
  { accessorKey: "id", header: "Id", enableHiding: false },
  { accessorKey: "name", header: "Name", meta: { label: "Full name" } },
  { accessorKey: "age", header: "Age" },
]
const mount = (props: Partial<ComponentProps<typeof ViewMenu>> = {}) =>
  render(ViewMenu, { columns, ...props })
const search = () => screen.getByPlaceholderText("Search columns...")
const open = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole("combobox", { name: "Toggle columns" }))
  await waitFor(() => expect(document.activeElement).toBe(search()))
}
const options = () =>
  screen.queryAllByRole("option").map(option => option.textContent!.trim())
const option = (name: string) => screen.getByRole("option", { name })
const isOn = (name: string) => option(name).getAttribute("aria-selected")
const highlighted = () =>
  document.querySelector("[role=option][data-selected]")?.textContent?.trim()

describe("the view menu", () => {
  it("lists the columns with data that can hide", async () => {
    mount()
    await open(userEvent.setup())
    expect(options()).toEqual(["Full name", "Age"])
  })

  it("does not move the page when it opens, and has the focus when clicked", async () => {
    mount()
    expect(await scrollsOnOpen(() => open(userEvent.setup()))).toBe(false)
    await userEvent.keyboard("{Escape}")
    await expectFocusOnPress(
      screen.getByRole("combobox", { name: "Toggle columns" }),
    )
  })

  it("hides and shows a column, and says so", async () => {
    const user = userEvent.setup()
    const onColumnVisibilityChange = vi.fn()
    const { container } = mount({ menu: { onColumnVisibilityChange } })
    await open(user)
    expect(isOn("Age")).toBe("true")
    await user.click(option("Age"))
    expect(captured.table.atoms.columnVisibility.get()).toEqual({ age: false })
    expect(isOn("Age")).toBe("false")
    expect(cellsOf(container, "age")).toEqual([])
    await user.click(option("Age"))
    expect(isOn("Age")).toBe("true")
    expect(cellsOf(container, "age")).toHaveLength(3)
    expect(onColumnVisibilityChange.mock.calls).toEqual([
      ["age", false],
      ["age", true],
    ])
  })

  it("works by keyboard alone", async () => {
    const user = userEvent.setup()
    mount()
    screen.getByRole("combobox", { name: "Toggle columns" }).focus()
    await user.keyboard("{Enter}")
    await screen.findByPlaceholderText("Search columns...")
    await waitFor(() => expect(document.activeElement).toBe(search()))
    await user.keyboard("{ArrowDown}{Enter}")
    expect(captured.table.atoms.columnVisibility.get()).toEqual({ age: false })
  })

  it("keeps a locked column on", async () => {
    const user = userEvent.setup()
    mount({ menu: { lockedColumnIds: ["id"] } })
    await open(user)
    expect(options()).toEqual(["Id", "Full name", "Age"])
    await user.click(option("Id"))
    expect(isOn("Id")).toBe("true")
    expect(option("Id").getAttribute("aria-disabled")).toBe("true")
    expect(captured.table.getColumn("id")!.getIsVisible()).toBe(true)
  })

  it("tells a screen reader which list the search box drives", async () => {
    mount()
    await open(userEvent.setup())
    expectNamedList(search(), "Search columns...")
  })

  it("searches its list, and gives it back in the same order", async () => {
    const user = userEvent.setup()
    mount()
    await open(user)
    await user.type(search(), "ag")
    expect(options()).toEqual(["Age"])
    await user.type(search(), "x")
    expect(options()).toEqual([])
    expect(screen.getByText("No columns found.")).toBeTruthy()
    await user.clear(search())
    expect(options()).toEqual(["Full name", "Age"])
  })

  it("has a reset button when someone listens", async () => {
    const user = userEvent.setup()
    const onReset = vi.fn()
    mount({ menu: { onReset, resetLabel: "Start over" } })
    await open(user)
    await user.click(screen.getByRole("button", { name: "Start over" }))
    expect(onReset).toHaveBeenCalledOnce()
  })

  it("has no reset button when no one does", async () => {
    mount()
    await open(userEvent.setup())
    expect(screen.queryByText("Reset to defaults")).toBeNull()
  })

  it("takes a trigger of your own", async () => {
    mount({ ownTrigger: true })
    await userEvent.click(screen.getByRole("button", { name: "Mine" }))
    await screen.findByPlaceholderText("Search columns...")
    expect(
      screen.queryByRole("combobox", { name: "Toggle columns" }),
    ).toBeNull()
  })

  it("follows new columns", async () => {
    const user = userEvent.setup()
    const { rerender } = mount()
    await open(user)
    await rerender({ columns: columns.slice(0, 3) })
    expect(options()).toEqual(["Full name"])
  })

  it("keeps the found columns while it closes", async () => {
    const user = userEvent.setup()
    mount()
    await open(user)
    await user.type(search(), "age")
    expect(options()).toEqual(["Age"])
    const list = screen.getByRole("listbox")
    const added: string[] = []
    const observer = new MutationObserver(records => {
      for (const { addedNodes } of records)
        for (const node of addedNodes) added.push(node.textContent ?? "")
    })
    observer.observe(list, { childList: true, subtree: true })
    await user.keyboard("{Escape}")
    for (let i = 0; i < 5; i++) await tick()
    expect(added.join("")).not.toContain("Full name")
    observer.disconnect()
    await open(user)
    expect(options()).toEqual(["Full name", "Age"])
  })

  it("keeps the highlighted choice when new rows arrive", async () => {
    const user = userEvent.setup()
    const { rerender } = mount()
    await open(user)
    await waitFor(() => expect(highlighted()).toBe("Full name"))
    await user.keyboard("{ArrowDown}")
    expect(highlighted()).toBe("Age")
    await rerender({ data: people(4) })
    await tick()
    expect(highlighted()).toBe("Age")
  })
})
