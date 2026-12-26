import { fireEvent, render, screen } from "@testing-library/svelte"
import userEvent from "@testing-library/user-event"
import { expect, it, vi } from "vitest"
import Keys from "./fixtures/Keys.svelte"
import Paged from "./fixtures/Paged.svelte"
import { columns, people } from "./helpers"

const setup = () => {
  const onF = vi.fn()
  const onShiftF = vi.fn()
  return { onF, onShiftF, ...render(Keys, { onF, onShiftF }) }
}

it("runs on its exact keys, and stops with its component", async () => {
  const user = userEvent.setup()
  const { onF, onShiftF, unmount } = setup()
  await user.keyboard("f")
  await user.keyboard("{Control>}f{/Control}{Alt>}f{/Alt}")
  expect(onF).toHaveBeenCalledTimes(1)
  expect(onShiftF).not.toHaveBeenCalled()
  await user.keyboard("{Shift>}F{/Shift}")
  expect(onShiftF).toHaveBeenCalledTimes(1)
  unmount()
  await user.keyboard("f")
  expect(onF).toHaveBeenCalledTimes(1)
})

it("rests while someone types, is in a menu, or handled the key", async () => {
  const user = userEvent.setup()
  const { onF, getByRole } = setup()
  for (const role of ["textbox", "menuitem", "button"]) {
    getByRole(role).focus()
    await user.keyboard("f")
  }
  expect(onF).not.toHaveBeenCalled()
})

it("follows its condition and its handler", async () => {
  const { onF, onShiftF, rerender } = setup()
  // Whether the page still gets the key.
  const press = () => fireEvent.keyDown(document.body, { key: "f" })
  await rerender({ isOpen: true })
  expect(await press()).toBe(true)
  expect(onF).not.toHaveBeenCalled()
  const next = vi.fn()
  await rerender({ isOpen: false, onF: next })
  expect(await press()).toBe(false)
  expect(next).toHaveBeenCalledTimes(1)
  expect(onF).not.toHaveBeenCalled()
  expect(onShiftF).not.toHaveBeenCalled()
})

it("leaves a letter to the list or the select it is typed in", async () => {
  const onTrigger = vi.fn()
  const user = userEvent.setup()
  render(Keys, { onF: onTrigger, onShiftF: () => {} })
  render(Paged, { root: { data: people(25), columns } })
  // Bits UI's own select, closed and then open.
  const trigger = document.querySelector<HTMLElement>(
    '[data-slot="select-trigger"]',
  )!
  trigger.focus()
  await fireEvent.keyDown(trigger, { key: "f" })
  await user.click(trigger)
  await fireEvent.keyDown(await screen.findByRole("option", { name: "25" }), {
    key: "f",
  })
  expect(onTrigger).not.toHaveBeenCalled()
})
