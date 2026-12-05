/**
 * Niko items written before triggers took `render` pass `asChild`. A Radix
 * user who updates one item gets the new primitives while the rest of their
 * Niko code still says `asChild`, so it must keep working (deprecated).
 * Runs in the `radix` Vitest project (vitest.config.ts).
 */
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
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
import {
  DropdownMenu,
  DropdownMenuTrigger,
} from "@/components/niko-table/primitives/dropdown-menu"
import {
  Dialog,
  DialogTrigger,
} from "@/components/niko-table/primitives/dialog"

let consoleError: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  consoleError = vi.spyOn(console, "error")
})
afterEach(() => {
  cleanup()
  consoleError.mockRestore()
})

it("an old-style asChild trigger renders one button and opens", async () => {
  render(
    <TooltipProvider>
      <Popover>
        <Tooltip>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>
              <Button>Open</Button>
            </PopoverTrigger>
          </TooltipTrigger>
          <TooltipContent>Hint</TooltipContent>
        </Tooltip>
        <PopoverContent>Body</PopoverContent>
      </Popover>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button>Menu</Button>
        </DropdownMenuTrigger>
      </DropdownMenu>
      <Dialog>
        <DialogTrigger asChild>
          <Button>Dialog</Button>
        </DialogTrigger>
      </Dialog>
    </TooltipProvider>,
  )
  expect(document.querySelector("button button")).toBeNull()
  expect(screen.getAllByRole("button")).toHaveLength(3)
  await userEvent.click(screen.getByRole("button", { name: "Open" }))
  expect(screen.getByText("Body")).toBeTruthy()
  expect(consoleError).not.toHaveBeenCalled()
})
