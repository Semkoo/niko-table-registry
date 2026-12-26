import { fireEvent, render, waitFor } from "@testing-library/svelte"
import userEvent from "@testing-library/user-event"
import { tick } from "svelte"
import { afterEach, describe, expect, it, vi } from "vitest"
import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
import CardMenu from "./fixtures/CardMenu.svelte"
import PersonMenu from "./fixtures/PersonMenu.svelte"
import RowMenus from "./fixtures/RowMenus.svelte"
import { people, rowOf } from "./helpers"

afterEach(() => void vi.useRealTimers())

const menu = () => document.querySelector("[role=menu]")
const items = () => [
  ...document.querySelectorAll<HTMLElement>("[role=menuitem]"),
]
const marked = (container: Element) =>
  [...container.querySelectorAll<HTMLElement>("[data-context-menu-open]")].map(
    row => row.dataset.rowId,
  )

/** Whether the row took the right-click from the browser. */
async function rightClick(element: Element) {
  const isLeft = element.dispatchEvent(
    new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
      clientX: 5,
      clientY: 6,
    }),
  )
  await tick()
  return !isLeft
}

describe("the right-click menu", () => {
  it("opens for the row under the pointer, which it marks", async () => {
    const onEdit = vi.fn()
    const { container } = render(RowMenus, { onEdit })
    await tick()
    expect(await rightClick(rowOf(container, "p1").querySelector("td")!)).toBe(
      true,
    )
    await waitFor(() => expect(menu()?.textContent).toContain("Edit Person 01"))
    expect(marked(container)).toEqual(["p1"])
    const [edit] = items()
    expect(edit!.dataset.slot).toBe("context-menu-item")
    const last = items().at(-1)!
    expect(last.hasAttribute("data-disabled")).toBe(true)
    expect(last.dataset.variant).toBe("destructive")

    await userEvent.click(edit!)
    expect(onEdit).toHaveBeenCalledWith("p1")
    await waitFor(() => expect(menu()).toBeNull())
    expect(marked(container)).toEqual([])

    await rightClick(rowOf(container, "p2"))
    await waitFor(() => expect(menu()?.textContent).toContain("Edit Person 02"))
  })

  // Browsers send no second `contextmenu` through an open menu: there the click
  // only closes it. This proves what the slot does when one arrives.
  it("moves its one menu to the row of the next contextmenu event", async () => {
    const { container } = render(RowMenus)
    await rightClick(rowOf(container, "p0"))
    await rightClick(rowOf(container, "p2"))
    await waitFor(() => expect(menu()?.textContent).toContain("Edit Person 02"))
    expect(marked(container)).toEqual(["p2"])
  })

  it("leaves the header, and rows it is not for, to the browser", async () => {
    const { container } = render(RowMenus, {
      enabledFor: person => person.id !== "p0",
    })
    expect(await rightClick(container.querySelector("th")!)).toBe(false)
    expect(await rightClick(rowOf(container, "p0"))).toBe(false)
    expect(menu()).toBeNull()
    expect(await rightClick(rowOf(container, "p1"))).toBe(true)
  })

  it("leaves a group's row to the browser", async () => {
    const { container } = render(RowMenus, {
      isGrouped: true,
      initialState: { grouping: ["name"], expanded: true },
    })
    expect(await rightClick(rowOf(container, "name:Person 00"))).toBe(false)
    expect(await rightClick(rowOf(container, "p0"))).toBe(true)
  })

  it("leaves a right-click that something in the row has handled", async () => {
    const { container } = render(RowMenus)
    const own = [...rowOf(container, "p0").querySelectorAll("button")].find(
      button => button.textContent.includes("Own"),
    )!
    await rightClick(own)
    expect(menu()).toBeNull()
    expect(marked(container)).toEqual([])
  })

  it("follows its row while open, and closes when the row goes", async () => {
    const { container, rerender } = render(RowMenus)
    await rightClick(rowOf(container, "p1"))
    await waitFor(() => expect(menu()?.textContent).toContain("Person 01"))
    const renamed = people(3).map(person => ({ ...person, name: "Renamed" }))
    await rerender({ data: renamed })
    expect(menu()?.textContent).toContain("Edit Renamed")
    await rerender({ data: renamed.filter(({ id }) => id !== "p1") })
    await waitFor(() => expect(menu()).toBeNull())
    expect(marked(container)).toEqual([])
    // Back again: the menu stays closed.
    await rerender({ data: renamed })
    expect(menu()).toBeNull()
  })

  it("comes and goes with its component, and leaves nothing behind", async () => {
    const { container, rerender } = render(RowMenus, { has: false })
    expect(await rightClick(rowOf(container, "p0"))).toBe(false)
    await rerender({ has: true })
    expect(await rightClick(rowOf(container, "p0"))).toBe(true)
    await rerender({ has: false })
    await waitFor(() => expect(menu()).toBeNull())
    expect(await rightClick(rowOf(container, "p0"))).toBe(false)
    expect(
      document.querySelectorAll("[data-slot=context-menu-trigger]"),
    ).toHaveLength(0)
  })

  it("opens on a long press, but not on a scroll or a tap", async () => {
    vi.useFakeTimers()
    const { container } = render(RowMenus)
    await tick()
    const press = (type: string, pointerType = "touch", clientY = 0) =>
      rowOf(container, "p0").dispatchEvent(
        Object.assign(new MouseEvent(type, { bubbles: true, clientY }), {
          pointerType,
        }),
      )
    press("pointerdown")
    press("pointercancel")
    await vi.advanceTimersByTimeAsync(1000)
    press("pointerdown")
    press("pointerup")
    await vi.advanceTimersByTimeAsync(1000)
    press("pointerdown")
    press("pointermove", "touch", 30)
    await vi.advanceTimersByTimeAsync(1000)
    press("pointerdown", "mouse")
    await vi.advanceTimersByTimeAsync(1000)
    expect(menu()).toBeNull()

    press("pointerdown")
    // A finger is never quite still.
    press("pointermove", "touch", 3)
    await vi.advanceTimersByTimeAsync(1000)
    expect(menu()?.textContent).toContain("Edit Person 00")
  })
})

it("draws the same menu in a dropdown", async () => {
  const onEdit = vi.fn()
  const { getAllByText } = render(RowMenus, { onEdit })
  await fireEvent.keyDown(getAllByText("Actions")[2]!, { key: "Enter" })
  await waitFor(() => expect(menu()?.textContent).toContain("Edit Person 02"))
  expect(items().map(item => item.textContent.trim())).toEqual([
    "Edit Person 02",
    "More",
    "Delete",
  ])
  expect(items()[0]!.dataset.slot).toBe("dropdown-menu-item")
  await userEvent.click(items()[0]!)
  expect(onEdit).toHaveBeenCalledWith("p2")
})

it("keeps the focus in the table when a row with it moves or goes away", async () => {
  const { container, getAllByText, rerender } = render(RowMenus, {
    data: people(4),
  })
  const box = container.querySelector("[data-slot=table-container]")
  const last = getAllByText("Actions")[3]!
  last.focus()
  await rerender({ data: people(4).reverse() })
  await tick()
  expect(document.activeElement).toBe(last)
  await rerender({ data: people(4) })
  await tick()

  // With its menu open, and a submenu of it.
  getAllByText("Actions")[1]!.focus()
  await fireEvent.keyDown(document.activeElement!, { key: "Enter" })
  await waitFor(() =>
    expect(menu()?.contains(document.activeElement)).toBe(true),
  )
  const more = items().find(item => item.textContent.includes("More"))!
  more.focus()
  await fireEvent.keyDown(more, { key: "ArrowRight" })
  await waitFor(() =>
    expect(document.activeElement?.textContent).toContain("Archive"),
  )
  await rerender({ data: people(4).filter(({ id }) => id !== "p1") })
  await waitFor(() => expect(menu()).toBeNull())
  expect(document.activeElement).toBe(box)

  getAllByText("Actions")[0]!.focus()
  await rerender({ data: people(4).filter(({ id }) => id > "p1") })
  await tick()
  expect(document.activeElement).toBe(box)

  // Not when the focus was elsewhere.
  ;(document.activeElement as HTMLElement).blur()
  await rerender({ data: [] })
  await tick()
  expect(document.activeElement).toBe(document.body)
})

it("leaves the focus alone when the mouse moves over a menu that fades out", async () => {
  const { getAllByText } = render(RowMenus)
  getAllByText("Actions")[0]!.focus()
  await fireEvent.keyDown(document.activeElement!, { key: "Enter" })
  await waitFor(() =>
    expect(menu()?.contains(document.activeElement)).toBe(true),
  )
  const other = items()[1]!
  const hover = (type: string) =>
    other.dispatchEvent(
      new PointerEvent(type, {
        bubbles: type === "pointermove",
        cancelable: true,
        pointerType: "mouse",
      }),
    )
  // jsdom has no animations: say by hand that the menu is on its way out.
  menu()!.setAttribute("data-state", "closed")
  const focus = vi.spyOn(HTMLElement.prototype, "focus")
  hover("pointermove")
  hover("pointerleave")
  expect(focus).not.toHaveBeenCalled()
  menu()!.setAttribute("data-state", "open")
  hover("pointermove")
  expect(document.activeElement).toBe(other)
  focus.mockRestore()
})

it("gives a card the same menu, which follows its record", async () => {
  const [first, second] = people(2)
  const { getByText, rerender } = render(CardMenu, { person: first! })
  await rightClick(getByText("Card"))
  await waitFor(() => expect(menu()?.textContent).toContain("Edit Person 00"))
  await rerender({ person: second! })
  expect(menu()?.textContent).toContain("Edit Person 01")
})

it("says what is wrong outside a row menu", () => {
  expect(() => render(PersonMenu)).toThrow(
    /useDataTableRow .* inside a DataTableRowMenuScope/,
  )
  expect(() => render(RowMenuItem)).toThrow(
    /Row menu pieces .* inside a DataTableRowMenuScope/,
  )
})
