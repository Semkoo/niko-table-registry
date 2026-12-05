/**
 * The React Aria build's tooltip trigger makes its element focusable (shadcn
 * wraps it in React Aria's Focusable). A `tabIndex` set on the element wins,
 * so a hint inside a menu stays out of the tab order, as on the other bases.
 */
import { cleanup, render } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/niko-table/primitives/tooltip"

afterEach(cleanup)

const hint = (tabIndex?: number) => (
  <Tooltip>
    <TooltipTrigger render={<span data-testid="hint" tabIndex={tabIndex} />}>
      ?
    </TooltipTrigger>
    <TooltipContent>Hold Shift to sort by more columns</TooltipContent>
  </Tooltip>
)

describe("tooltip trigger", () => {
  it("is a tab stop by default", () => {
    const { getByTestId } = render(hint())
    expect(getByTestId("hint").getAttribute("tabindex")).toBe("0")
  })

  it("keeps a tabIndex its element sets", () => {
    const { getByTestId } = render(hint(-1))
    expect(getByTestId("hint").getAttribute("tabindex")).toBe("-1")
  })
})
