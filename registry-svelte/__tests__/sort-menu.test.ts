/** The sort menu: add, change, remove and reset sorts. Drags: the browser test. */
import { render, screen, waitFor, within } from "@testing-library/svelte"
import userEvent from "@testing-library/user-event"
import type { SortingState } from "@tanstack/svelte-table"
import { tick, type ComponentProps } from "svelte"
import { describe, expect, it, vi } from "vitest"
import SortMenu from "./fixtures/SortMenu.svelte"
import {
  expectFocusOnPress,
  expectNamedList,
  scrollsOnOpen,
  textOf,
} from "./helpers"
import { rawBox } from "./state.svelte"

const NAME = { id: "name", desc: false }
const CITY = { id: "city", desc: true }

function setup(
  start: SortingState = [NAME, CITY],
  root: Partial<ComponentProps<typeof SortMenu>["root"]> = {},
) {
  const model = rawBox(start)
  const onSortingChange = vi.fn()
  render(SortMenu, {
    root: {
      data: [{ id: "1", name: "Alice", city: "Oslo", age: 30, note: "" }],
      columns: [
        { accessorKey: "name", meta: { label: "Name" } },
        { accessorKey: "city", meta: { label: "City" } },
        { accessorKey: "age", meta: { label: "Age", variant: "number" } },
        { accessorKey: "note", enableSorting: false },
      ],
      ...root,
    },
    menu: { onSortingChange },
    get sorting() {
      return model.value
    },
    set sorting(value) {
      model.value = value!
    },
  })
  return { user: userEvent.setup(), model, onSortingChange }
}
const trigger = () => screen.getByRole("button", { name: /^Sort/ })
const items = () => screen.queryAllByRole("listitem")
const button = (name: string) => screen.getByRole("button", { name })

describe("sort menu", () => {
  it("lists the sorts, with a name on every control", async () => {
    const { user } = setup()
    expect(textOf(trigger())).toBe("Sort 2")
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
    expectNamedList(
      await screen.findByPlaceholderText("Search fields..."),
      "Search fields...",
    )
    expect(screen.getAllByRole("option").map(textOf)).toEqual(["Age"])
    await user.click(screen.getByRole("option", { name: "Age" }))
    expect(model.value).toEqual([{ id: "age", desc: false }, CITY])
    await waitFor(() => expect(document.activeElement).toBe(button("Age")))
    expect(screen.getAllByRole("dialog")).toHaveLength(1)
  })

  it("searches the fields by their names", async () => {
    const { user } = setup([NAME])
    await user.click(trigger())
    await user.click(button("Name"))
    const search = await screen.findByPlaceholderText("Search fields...")
    await user.type(search, "CI")
    expect(screen.getAllByRole("option").map(textOf)).toEqual(["City"])
    await user.type(search, "x")
    expect(screen.queryAllByRole("option")).toEqual([])
    expect(screen.getByText("No fields found.")).toBeTruthy()
  })

  it("changes the direction", async () => {
    const { user, model } = setup()
    await user.click(trigger())
    screen.getByRole("combobox", { name: "Name direction" }).focus()
    await user.keyboard("{Enter}")
    const list = await screen.findByRole("listbox", { name: "Name direction" })
    await user.click(within(list).getByRole("option", { name: "Desc" }))
    expect(model.value).toEqual([{ id: "name", desc: true }, CITY])
  })

  it("follows a sort set elsewhere while it is open", async () => {
    const { user, model } = setup()
    await user.click(trigger())
    model.value = [{ id: "age", desc: true }]
    await tick()
    expect(items()).toHaveLength(1)
    const direction = screen.getByRole("combobox", { name: "Age direction" })
    expect(textOf(direction)).toBe("High to Low")
    model.value = [{ id: "age", desc: false }]
    await tick()
    expect(textOf(direction)).toBe("Low to High")
  })

  it("works on a column with a nested key", async () => {
    const { user, model } = setup([{ id: "boss_city", desc: false }], {
      columns: [{ accessorKey: "boss.city", meta: { label: "Office" } }],
    })
    await user.click(trigger())
    expect(button("Office")).toBeTruthy()
    screen.getByRole("combobox", { name: "Office direction" }).focus()
    await user.keyboard("{Enter}")
    await user.click(await screen.findByRole("option", { name: "Desc" }))
    expect(model.value).toEqual([{ id: "boss_city", desc: true }])
  })

  it.each(["button", "{Delete}", "{Backspace}"])(
    "removes a sort by %s",
    async how => {
      const { user, model } = setup()
      await user.click(trigger())
      if (how === "button") await user.click(button("Remove Name sort"))
      else {
        items()[0]!.focus()
        await user.keyboard(how)
      }
      expect(model.value).toEqual([CITY])
      await waitFor(() =>
        expect(document.activeElement).toBe(button("Add sort")),
      )
    },
  )

  it("resets to the initial sorting", async () => {
    const { user, model } = setup([NAME, CITY], {
      initialState: { sorting: [CITY] },
    })
    await user.click(trigger())
    await user.click(button("Remove City sort"))
    await user.click(button("Reset sorting"))
    expect(model.value).toEqual([CITY])
  })

  it("resets to none without an initial sorting", async () => {
    const { user, model } = setup()
    await user.click(trigger())
    await user.click(button("Reset sorting"))
    expect(model.value).toEqual([])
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
    await tick()
    trigger().focus()
    await user.keyboard("{Backspace}")
    expect(model.value).toEqual([])
  })

  it("offers one sort only where several are off", async () => {
    const { user } = setup([NAME], { config: { enableMultiSort: false } })
    await user.click(trigger())
    expect(await screen.findByText("Reset sorting")).toBeTruthy()
    expect(screen.queryByText("Add sort")).toBeNull()
  })

  it("says places in a drag, and Escape ends it but not the menu", async () => {
    // jsdom has none.
    document.getAnimations = Element.prototype.getAnimations = () => []
    const { user, model } = setup()
    await user.click(trigger())
    // Where dnd-kit speaks. Before it is there, a drag says nothing.
    await screen.findByRole("status")
    button("Reorder Name sort").focus()
    await user.keyboard(" ")
    await screen.findByText("Picked up the item at position 1.")
    // The page stays where it is while dnd-kit measures the rows.
    document.documentElement.scrollTop = 50
    expect(document.documentElement.scrollTop).toBe(0)
    await user.keyboard("{Escape}")
    await screen.findByText("Move cancelled.")
    expect(screen.getByRole("dialog")).toBeTruthy()
    expect(model.value).toEqual([NAME, CITY])
    document.documentElement.scrollTop = 50
    expect(document.documentElement.scrollTop).toBe(50)
    document.documentElement.scrollTop = 0
  })

  it("shows a column that is twice in the sort once", async () => {
    const { user, model } = setup([NAME, CITY, { ...NAME, desc: true }])
    await user.click(trigger())
    expect(items()).toHaveLength(2)
    expect(textOf(trigger())).toBe("Sort 2")
    await user.click(button("Add sort"))
    expect(model.value).toEqual([NAME, CITY, { id: "age", desc: false }])
  })

  describe("a drag by key", () => {
    const AGE = { id: "age", desc: false }
    async function pickUp(start = [NAME, CITY, AGE]) {
      // jsdom has none.
      document.getAnimations = Element.prototype.getAnimations = () => []
      const menu = setup(start)
      await menu.user.click(trigger())
      await screen.findByRole("status")
      button("Reorder Name sort").focus()
      await menu.user.keyboard(" ")
      await screen.findByText("Picked up the item at position 1.")
      return menu
    }
    const ended = () =>
      waitFor(() => {
        expect(document.querySelector("[data-dnd-dragging]")).toBeNull()
        expect(isHeld()).toBe(false)
      })

    /** Set by the list, for as long as a row is dragged by key. */
    const isHeld = () => Object.hasOwn(document.documentElement, "scrollTop")

    it("holds the page for a key on a handle, and for no other", async () => {
      const { user } = setup()
      await user.click(trigger())
      const keys: boolean[] = []
      const note = () => keys.push(isHeld())
      document.addEventListener("keydown", note)
      button("Name").focus()
      await user.keyboard("x")
      button("Reorder Name sort").focus()
      await user.keyboard("x")
      document.removeEventListener("keydown", note)
      expect(keys).toEqual([false, true])
      await waitFor(() => expect(isHeld()).toBe(false))
    })

    it("ends when a sort is removed from inside", async () => {
      const { user, model } = await pickUp()
      await user.keyboard("{Delete}")
      expect(model.value).toEqual([CITY, AGE])
      await ended()
      await user.keyboard("{ArrowDown}{ArrowDown}{Enter}")
      // Enter is for "Add sort", which has the focus now.
      expect(model.value).toEqual([CITY, AGE, NAME])
    })

    it.each([
      ["without the dragged one", [CITY, AGE]],
      ["with it at another place", [CITY, NAME]],
    ])("ends when the page sets a sort %s", async (_, next) => {
      const { user, model } = await pickUp()
      expect(isHeld()).toBe(true)
      model.value = next
      await tick()
      await ended()
      await user.keyboard("{ArrowDown}{ArrowDown} ")
      expect(model.value).toEqual(next)
      expect(items().map(item => item.textContent)).toHaveLength(2)
    })
  })

  it("does not make the page jump, and takes the focus on press", async () => {
    const { user } = setup()
    await expectFocusOnPress(trigger())
    expect(await scrollsOnOpen(() => user.click(trigger()))).toBe(false)
    await expectFocusOnPress(button("Name"))
    expect(await scrollsOnOpen(() => user.click(button("Name")))).toBe(false)
  })
})
