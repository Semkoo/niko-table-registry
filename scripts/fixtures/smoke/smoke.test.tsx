/**
 * Install smoke test. scripts/test-install-local.mjs copies this file into the
 * app it installed Niko Table into and runs it with Vitest (jsdom) and
 * TZ=America/New_York, so it runs against that base's primitives (the same
 * source on every base; only the primitives differ).
 */
import { readFileSync } from "node:fs"
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import OrdersTable from "@/components/orders-table/orders-table"
import TeamTable from "@/components/team-table/team-table"
import TicketsTable from "@/components/tickets-table/tickets-table"
import { Button } from "@/components/niko-table/primitives/button"
import { Calendar } from "@/components/niko-table/primitives/calendar"
import {
  Dialog,
  DialogTrigger,
} from "@/components/niko-table/primitives/dialog"
import {
  DropdownMenu,
  DropdownMenuTrigger,
} from "@/components/niko-table/primitives/dropdown-menu"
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

// jsdom has no layout or observers; table code measures elements.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as never
window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }) as MediaQueryList
Element.prototype.scrollIntoView ??= () => {}
Element.prototype.hasPointerCapture ??= () => false
Element.prototype.setPointerCapture ??= () => {}
Element.prototype.releasePointerCapture ??= () => {}
// UI SDK waits on Web Animations before it shows or hides a popup.
Element.prototype.getAnimations ??= () => []

let consoleError: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  consoleError = vi.spyOn(console, "error")
})
afterEach(() => {
  cleanup()
  consoleError.mockRestore()
})

describe.each([
  ["orders", OrdersTable],
  ["team", TeamTable],
  ["tickets", TicketsTable],
])("%s block", (_, Block) => {
  it("renders with no nested buttons and no console error", () => {
    render(<Block />)
    expect(screen.getAllByRole("row").length).toBeGreaterThan(1)
    expect(document.querySelector("button button")).toBeNull()
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('shows the label "View" on the View button', () => {
    render(<Block />)
    const view = screen.getByRole("combobox", { name: "Toggle columns" })
    expect(view.textContent).toContain("View")
  })
})

describe("Calendar primitive", () => {
  it("selects the clicked day in local time", async () => {
    const onSelect = vi.fn()
    render(
      <Calendar
        mode="single"
        selected={new Date(2026, 9, 16)}
        defaultMonth={new Date(2026, 9, 16)}
        onSelect={onSelect}
      />,
    )
    // react-day-picker days are buttons; React Aria and UI SDK days are cells.
    const day = [
      ...screen.queryAllByRole("button"),
      ...screen.queryAllByRole("gridcell"),
    ].find(element => element.textContent === "20")
    expect(day).toBeTruthy()
    await userEvent.click(day!)
    const date: Date = onSelect.mock.calls[0][0]
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([
      2026, 9, 20,
    ])
  })
})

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

// Niko code written before triggers took `render` passes `asChild` (Radix and
// React Aria; Base UI never had it). It keeps working, deprecated, so updating
// one item does not break the items not yet updated. UI SDK never had a Niko
// release, so no UI SDK project has old-style Niko code.
const style: string = JSON.parse(readFileSync("components.json", "utf8")).style
const noLegacy = style.startsWith("base-") || style.startsWith("ui-sdk-")
// Cast: `asChild` is typed only in the Radix and React Aria primitives.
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
