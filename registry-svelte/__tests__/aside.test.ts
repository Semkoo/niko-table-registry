/** The panel beside a table. */
import { render, screen } from "@testing-library/svelte"
import userEvent from "@testing-library/user-event"
import { tick } from "svelte"
import { expect, it, vi } from "vitest"
import DataTableAsideClose from "#lib/components/niko-table/components/data-table-aside-close.svelte"
import Aside from "./fixtures/Aside.svelte"
import AsideApart from "./fixtures/AsideApart.svelte"

const panel = () => screen.queryByRole("complementary", { name: "Details" })
const button = (name: string) => screen.getByRole("button", { name })

it("opens and closes by itself, by keyboard too", async () => {
  render(Aside)
  expect(panel()).toBeNull()
  expect(button("Show").getAttribute("aria-expanded")).toBe("false")
  expect(button("Show").getAttribute("type")).toBe("button")

  await userEvent.tab()
  await userEvent.keyboard("{Enter}")
  expect(panel()!.className.split(" ")).toEqual(
    expect.arrayContaining([
      "w-80",
      "p-4",
      "sticky",
      "top-0",
      "slide-in-from-right",
    ]),
  )
  expect(screen.getByRole("heading", { level: 3 }).textContent).toBe("Details")
  expect(button("Show").getAttribute("aria-expanded")).toBe("true")

  await userEvent.click(button("Show"))
  expect(panel()).toBeNull()
  await userEvent.click(button("Show"))
  await userEvent.click(button("Close"))
  expect(panel()).toBeNull()
})

it("starts open, on the left", () => {
  render(Aside, { open: true, side: "left" })
  expect(panel()!.className).toContain("slide-in-from-left")
})

it("shares bind:open between a trigger and a panel that sit apart", async () => {
  const onPress = vi.fn()
  const onOpenChange = vi.fn()
  const { component } = render(AsideApart, { onPress, onOpenChange })
  expect(screen.getAllByRole("button")).toHaveLength(1)
  await userEvent.click(button("Show"))
  expect(component.page.open).toBe(true)
  expect(onPress).toHaveBeenCalledTimes(1)
  expect(onOpenChange.mock.calls).toEqual([[true]])
  expect(button("Show").getAttribute("aria-expanded")).toBe("true")
  await userEvent.click(button("Close"))
  expect(component.page.open).toBe(false)
  component.page.open = true
  await tick()
  expect(panel()).not.toBeNull()
})

it("follows a parent that says no", async () => {
  render(AsideApart, { stay: true })
  await userEvent.click(button("Close"))
  expect(panel()).not.toBeNull()
})

it("says so when a piece is outside DataTableAside", () => {
  expect(() => render(DataTableAsideClose)).toThrow(/within DataTableAside/)
})
