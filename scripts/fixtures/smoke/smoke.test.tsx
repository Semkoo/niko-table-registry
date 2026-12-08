/**
 * Install smoke test. scripts/test-install-local.mjs copies this file into the
 * app it installed Niko Table into and runs it with Vitest (jsdom) and
 * TZ=America/New_York, on every base: the blocks render as installed.
 */
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import OrdersTable from "@/components/orders-table/orders-table"
import TeamTable from "@/components/team-table/team-table"
import TicketsTable from "@/components/tickets-table/tickets-table"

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
    // A combobox on Base UI and Radix, a plain button on React Aria.
    const view = screen.getByLabelText("Toggle columns")
    expect(view.textContent).toContain("View")
  })
})
