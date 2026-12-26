/** Where the focus goes when a change takes its control away. */
import { fireEvent, render, waitFor, within } from "@testing-library/svelte"
import { tick } from "svelte"
import { expect, it, vi } from "vitest"
import Focus from "./fixtures/Focus.svelte"
import FocusLayers, { LAYERS } from "./fixtures/FocusLayers.svelte"

const $ = <T extends HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!
const boxOf = (id: string) => $(`#${id} [data-slot=table-container]`)
/** Bits UI's layers wait for a frame or two. */
const settle = () => new Promise(resolve => setTimeout(resolve, 50))

/** The button of this table with the focus, pressed as with Enter. */
async function press(id: string, name: string) {
  const button = within($(`#${id}`))
    .getAllByRole("button", { name })
    .find(el => el.closest("[data-niko-table]")?.parentElement?.id === id)!
  button.focus()
  expect(document.activeElement).toBe(button)
  if (button.getAttribute("aria-haspopup") === "menu")
    await fireEvent.keyDown(button, { key: "Enter" })
  else button.click()
  await settle()
}
async function choose(role: "button" | "menuitem", name: string) {
  const item = await within(document.body).findByRole(role, { name })
  item.focus()
  if (role === "menuitem") await fireEvent.keyDown(item, { key: "Enter" })
  if (item.isConnected) item.click()
  await settle()
}

for (const id of ["first", "second"]) {
  it(`stays in the ${id} of two tables with the same rows`, async () => {
    render(Focus)
    await press(id, "Drop p1")
    expect(document.activeElement).toBe(boxOf(id))

    await press(id, "Menu p2")
    await choose("menuitem", "Delete")
    expect($("tr[data-row-id=p2]")).toBeNull()
    expect(document.activeElement).toBe(boxOf(id))

    await press(id, "Ask p3")
    await choose("button", "Yes")
    expect($("tr[data-row-id=p3]")).toBeNull()
    expect(document.activeElement).toBe(boxOf(id))
  })

  it(`stays in the ${id} table after a right-click menu`, async () => {
    render(Focus)
    const row = $(`#${id} tr[data-row-id=p1]`)
    within(row).getByRole("button", { name: "Drop p1" }).focus()
    await fireEvent.contextMenu(row)
    await choose("menuitem", "Delete")
    expect($("tr[data-row-id=p1]")).toBeNull()
    expect(document.activeElement).toBe(boxOf(id))
  })

  it(`stays in the ${id} table after its Reset`, async () => {
    render(Focus)
    await press(id, "Reset")
    expect(document.activeElement).toBe(boxOf(id))
  })

  it(`stays in the popover of the ${id} table`, async () => {
    render(Focus)
    await press(id, "Rows")
    await choose("button", "Pop p1")
    const popover = $("[data-slot=popover-content]")
    expect(popover.contains(document.activeElement)).toBe(true)
  })
}

it("stays in a table inside a row, and goes to the outer one with it", async () => {
  render(Focus, { nested: true })
  await press("inner", "Drop p2")
  expect(document.activeElement).toBe(boxOf("inner"))
  await press("inner", "Menu p1")
  await choose("menuitem", "Delete")
  expect(document.activeElement).toBe(boxOf("inner"))

  // This one takes the outer row away, and the table with it.
  await press("inner", "Drop p0")
  expect($("#inner")).toBeNull()
  expect(document.activeElement).toBe(boxOf("outer"))
})

it("leaves a control alone that is not in a table", async () => {
  const { getByRole } = render(Focus)
  const chip = getByRole("button", { name: "Chip p1" })
  chip.focus()
  chip.click()
  await tick()
  await settle()
  expect(chip.isConnected).toBe(false)
  expect(document.activeElement).toBe(document.body)
})

it.each([/^hide column/i, /pin to left/i, /group by/i])(
  "stays in the table after %s",
  async name => {
    render(Focus)
    const head = $("#second th")
    const button = within(head).getByRole("button", { name: /column actions/i })
    button.focus()
    await fireEvent.keyDown(button, { key: "Enter" })
    const item = await within(document.body).findByRole("menuitem", { name })
    item.focus()
    await fireEvent.keyDown(item, { key: "Enter" })
    if (item.isConnected) item.click()
    await waitFor(() => expect($("[role=menu]")).toBeNull())
    await settle()
    expect($("#second").contains(document.activeElement)).toBe(true)
  },
)

it.each(LAYERS)("finds the way back from a layer with %s", async layer => {
  const { getByRole } = render(FocusLayers, { layer })
  const isPanel = layer === "the last control inside it"
  const last = getByRole("button", { name: isPanel ? "Done" : "Drop p0" })
  last.focus()
  getByRole("button", { name: "Open" }).click()
  await settle()
  if (layer === "a table inside it")
    within($("#inside")).getByRole("button", { name: "Drop p0" }).focus()

  // A walk that never ends would hang the whole run: make it throw.
  const { closest } = Element.prototype
  let calls = 0
  const spy = vi.spyOn(Element.prototype, "closest")
  spy.mockImplementation(function (this: Element, selector: string) {
    if (++calls > 20_000) throw new Error("The walk does not end")
    return closest.call(this, selector)
  })
  try {
    const inside = getByRole("button", { name: "Drop inside" })
    inside.focus()
    inside.click()
    await settle()
    expect($("#first tr[data-row-id=p1]")).toBeNull()
    expect(document.activeElement).toBe(inside)

    const done = getByRole("button", { name: "Done" })
    done.focus()
    done.click()
    await settle()
  } finally {
    spy.mockRestore()
  }
  expect(calls).toBeLessThan(20_000)
  expect($("#first tr[data-row-id=p2]")).toBeNull()
  // The page's own control was the last one, but for the table in the layer.
  expect(document.activeElement).toBe(
    layer === "a table inside it" ? document.body : last,
  )
})
