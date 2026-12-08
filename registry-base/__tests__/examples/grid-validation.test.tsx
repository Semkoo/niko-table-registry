/**
 * The validation examples fold a cross-field rule (end after start) onto the
 * End cell. It must flag seed rows on load, and must settle after a commit:
 * judging on its own earlier verdict made it flip on and off forever.
 */
import { act, render, screen } from "@testing-library/react"
import { expect, test } from "vitest"

import { GridValidation } from "@/registry/bases/base/examples/niko-table/grid-validation"
import { GridValidationState } from "@/registry/bases/base/examples/niko-table/grid-validation-state"

const invalidCells = (root: HTMLElement) =>
  [...root.querySelectorAll("[aria-invalid='true']")].map(
    el => el.closest("td")?.textContent,
  )

for (const [name, Example] of [
  ["grid-validation", GridValidation],
  ["grid-validation-state", GridValidationState],
] as const) {
  test(`${name}: seed end-before-start is flagged and stays flagged`, async () => {
    const { container } = render(<Example />)
    const grid = container.querySelector("tbody")!.closest("table")!
    expect(invalidCells(grid)).toContain("19:15")

    await act(async () => screen.getAllByText("Add row")[0]!.click())
    expect(invalidCells(grid)).toContain("19:15")
  }, 10_000)
}
