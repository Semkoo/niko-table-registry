/**
 * Install smoke test, old-style triggers. scripts/test-install-local.mjs copies
 * this file next to smoke.test.tsx; its adapter imports become shadcn imports
 * on a base that ships no adapter (Radix takes `asChild` natively).
 */
import { readFileSync } from "node:fs"
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { Button } from "@/components/niko-table/adapters/button"
import { Dialog, DialogTrigger } from "@/components/niko-table/adapters/dialog"
import {
  DropdownMenu,
  DropdownMenuTrigger,
} from "@/components/niko-table/adapters/dropdown-menu"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/niko-table/adapters/popover"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/niko-table/adapters/tooltip"

// jsdom has no ResizeObserver; the Radix tooltip arrow needs one, and only
// mounts before the test ends on some runs.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as never

let consoleError: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  consoleError = vi.spyOn(console, "error")
})
afterEach(() => {
  cleanup()
  consoleError.mockRestore()
})

// Niko code written before triggers took `render` passes `asChild` (Radix and
// React Aria; Base UI never had it). It keeps working, deprecated, so updating
// one item does not break the items not yet updated. UI SDK never had a Niko
// release, so no UI SDK project has old-style Niko code.
const style: string = JSON.parse(readFileSync("components.json", "utf8")).style
const noLegacy = style.startsWith("base-") || style.startsWith("ui-sdk-")
// Cast: `asChild` is typed only in the Radix and React Aria components.
const legacy = { asChild: true } as object

describe.skipIf(noLegacy)("old-style asChild triggers", () => {
  it("render one button each, open, and log no error", async () => {
    render(
      <TooltipProvider>
        <Popover>
          <Tooltip>
            <TooltipTrigger {...legacy}>
              <PopoverTrigger {...legacy}>
                <Button>Open</Button>
              </PopoverTrigger>
            </TooltipTrigger>
            <TooltipContent>Hint</TooltipContent>
          </Tooltip>
          <PopoverContent>Body</PopoverContent>
        </Popover>
        <DropdownMenu>
          <DropdownMenuTrigger {...legacy}>
            <Button>Menu</Button>
          </DropdownMenuTrigger>
        </DropdownMenu>
        <Dialog>
          <DialogTrigger {...legacy}>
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
})
