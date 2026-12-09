/**
 * A parent's budget is the sum of its children's, so the "Selected Budget"
 * total must count each pound once: leaves only (#414).
 */
import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import TreeTableStateExample from "@/registry/bases/base/examples/niko-table/tree-table-state"

const selectedBudget = () =>
  screen.getByText("Selected Budget:").nextElementSibling?.textContent

describe("tree-table-state Selected Budget", () => {
  it("counts a selected parent and its children once", async () => {
    const user = userEvent.setup()
    await act(async () => {
      render(<TreeTableStateExample />)
    })

    // First "Select row" is Website Redesign ($50,000 = its children's sum).
    await user.click(screen.getAllByRole("checkbox", { name: "Select row" })[0])
    expect(selectedBudget()).toBe("$50,000")

    await user.click(screen.getByRole("checkbox", { name: "Select all" }))
    expect(selectedBudget()).toBe("$205,000")
  })
})
