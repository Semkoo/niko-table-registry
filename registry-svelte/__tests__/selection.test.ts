import { render, screen } from "@testing-library/svelte"
import userEvent from "@testing-library/user-event"
import { tick } from "svelte"
import { describe, expect, it, vi } from "vitest"
import Range from "./fixtures/Range.svelte"
import Selected from "./fixtures/Selected.svelte"
import SelectionBar from "./fixtures/SelectionBar.svelte"
import { captured } from "./helpers"

describe("the selection bar", () => {
  it.each([
    [1, "1 row selected"],
    [2, "2 rows selected"],
  ])("says how many rows are selected (%i)", (selectedCount, text) => {
    const { container } = render(SelectionBar, { bar: { selectedCount } })
    expect(container.textContent!.replaceAll(/\s+/g, " ")).toContain(text)
    expect(screen.getByRole("button", { name: "Delete" })).toBeTruthy()
    // No one listens to it.
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull()
  })

  it("is hidden when nothing is selected", () => {
    const { container } = render(SelectionBar, { bar: { selectedCount: 0 } })
    expect(container.textContent).toBe("")
  })

  it("calls onClear", async () => {
    const onClear = vi.fn()
    render(SelectionBar, { bar: { selectedCount: 1, onClear } })
    await userEvent.click(screen.getByRole("button", { name: "Clear" }))
    expect(onClear).toHaveBeenCalledOnce()
  })

  it("follows a selection you own, and clears it", async () => {
    const { container } = render(Selected)
    expect(container.textContent).toContain("row selected")
    // The bar turns selection on.
    captured.table.getRow("p2").toggleSelected()
    await tick()
    expect(container.textContent).toContain("rows selected")
    await userEvent.click(screen.getByRole("button", { name: "Clear" }))
    expect(captured.table.atoms.rowSelection.get()).toEqual({})
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull()
  })
})

describe("Shift", () => {
  it("selects a range in the order shown, without rows that cannot be", async () => {
    const user = userEvent.setup()
    const onRowSelection = vi.fn()
    render(Range, { onRowSelection })
    await tick()
    // Nothing changed yet.
    expect(onRowSelection).not.toHaveBeenCalled()
    captured.table.setSorting([{ id: "name", desc: true }])
    await tick()
    // 4 3 2 1 0
    const pressed = () =>
      screen
        .queryAllByRole("checkbox", { checked: true })
        .map(box => box.getAttribute("aria-label"))
    await user.click(screen.getByRole("checkbox", { name: "p4" }))
    expect(pressed()).toEqual(["p4"])
    await user.keyboard("{Shift>}")
    await user.click(screen.getByRole("checkbox", { name: "p1" }))
    await user.keyboard("{/Shift}")
    expect(pressed()).toEqual(["p4", "p3", "p1"])
    expect(onRowSelection).toHaveBeenCalledTimes(2)

    // By keyboard, where the checkbox sends no click.
    await user.keyboard(" ")
    expect(pressed()).toEqual(["p4", "p3"])
    screen.getByRole("checkbox", { name: "p0" }).focus()
    await user.keyboard("{Shift>} {/Shift}")
    expect(pressed()).toEqual(["p4", "p3", "p1", "p0"])
  })
})
