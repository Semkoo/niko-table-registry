/**
 * Triggers take a `render` element (the Base UI spelling) in every base: the
 * element becomes the trigger instead of being nested inside a second button.
 * Runs against the source primitives (Base UI). The Radix build's primitives
 * (registry-radix, `render` -> `asChild`) get the same assertions in the
 * install smoke test, scripts/fixtures/smoke/smoke.test.tsx.
 */
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it } from "vitest"
import { Button } from "@/components/niko-table/primitives/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/niko-table/primitives/popover"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/niko-table/primitives/tooltip"

afterEach(cleanup)

describe("primitive triggers take render", () => {
  it("renders the given element as the trigger", async () => {
    render(
      <Popover>
        <PopoverTrigger render={<Button />}>Open</PopoverTrigger>
        <PopoverContent>Body</PopoverContent>
      </Popover>,
    )
    expect(document.querySelector("button button")).toBeNull()
    await userEvent.click(screen.getByRole("button", { name: "Open" }))
    expect(screen.getByText("Body")).toBeTruthy()
  })

  it("keeps the label of an element that brings its own", () => {
    render(
      <Popover>
        <PopoverTrigger render={<Button>Columns</Button>} />
        <PopoverContent>Body</PopoverContent>
      </Popover>,
    )
    expect(document.querySelector("button button")).toBeNull()
    expect(screen.getByRole("button", { name: "Columns" })).toBeTruthy()
  })

  it("opens a popover whose trigger also has a tooltip", async () => {
    render(
      <TooltipProvider>
        <Popover>
          <Tooltip>
            <TooltipTrigger render={<PopoverTrigger render={<Button />} />}>
              Open
            </TooltipTrigger>
            <TooltipContent>Hint</TooltipContent>
          </Tooltip>
          <PopoverContent>Body</PopoverContent>
        </Popover>
      </TooltipProvider>,
    )
    expect(document.querySelector("button button")).toBeNull()
    await userEvent.click(screen.getByRole("button", { name: "Open" }))
    expect(screen.getByText("Body")).toBeTruthy()
  })
})
