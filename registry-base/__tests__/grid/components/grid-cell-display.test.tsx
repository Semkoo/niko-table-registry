/**
 * A grid draws hundreds of these on a fast scroll: a cell with text is one
 * element. Other content still gets the inner element that cuts it off.
 */
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, expect, test } from "vitest"

import { GridCellDisplay } from "@/components/niko-table/grid/cells/grid-cell-display"

afterEach(cleanup)

const cell = { status: "valid", isFocused: false, isSelected: false } as const

test("text is drawn by the button alone", () => {
  render(
    <GridCellDisplay {...cell} align="right">
      42
    </GridCellDisplay>,
  )
  const button = screen.getByRole("button", { name: "42" })
  expect(button.childElementCount).toBe(0)
  expect(button.className).toMatch(/\btruncate\b/)
  expect(button.className).toMatch(/\btext-right\b/)
  expect(button.tabIndex).toBe(-1)
})

test("other content is wrapped, so it is cut off too", () => {
  render(
    <GridCellDisplay {...cell}>
      <b>Ada</b>
    </GridCellDisplay>,
  )
  const inner = screen.getByRole("button", { name: "Ada" }).firstElementChild!
  expect(inner.className).toMatch(/\btruncate\b/)
  expect(inner.innerHTML).toBe("<b>Ada</b>")
})
