/**
 * Install smoke test. scripts/test-install-local.mjs copies this file into the
 * app it installed Niko Table into and runs it with Vitest (jsdom) and
 * TZ=America/New_York, so it runs against that base's primitives (the same
 * source on every base; only the primitives differ). On Base UI and Radix it
 * is first run through scripts/inline-adapters.mjs, as the registry build
 * does, since those builds ship no adapter.
 */
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import OrdersTable from "@/components/orders-table/orders-table"
import TeamTable from "@/components/team-table/team-table"
import TicketsTable from "@/components/tickets-table/tickets-table"
import { Button } from "@/components/niko-table/adapters/button"
import { Calendar } from "@/components/niko-table/adapters/calendar"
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
