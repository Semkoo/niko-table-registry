/**
 * Install smoke test, React Aria and UI SDK only (their code is hand-written;
 * shapes.test.tsx is Base UI-shaped, so it runs on the other bases).
 * scripts/test-install-local.mjs copies it as written: it drives the installed
 * date filter through its popover trigger.
 */
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { TableDateFilter } from "@/components/niko-table/filters/table-date-filter"

// jsdom has no layout or observers.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as never
Element.prototype.scrollIntoView ??= () => {}
// UI SDK waits for exit animations; jsdom has none.
Element.prototype.getAnimations ??= () => []

afterEach(cleanup)

describe("date filter", () => {
  it("opens from its trigger and filters by the clicked day in local time", async () => {
    const setFilterValue = vi.fn()
    // The two column methods the filter calls.
    const column = {
      getFilterValue: () => new Date(2026, 9, 16).getTime(),
      setFilterValue,
    }
    render(<TableDateFilter column={column as never} title="Placed" />)
    expect(document.querySelector("button button")).toBeNull()
    await userEvent.click(screen.getByRole("button", { name: /^Placed/ }))
    // UI SDK's popup is a `popover` element, and jsdom never shows one, so
    // Testing Library sees it as hidden.
    const day = (await screen.findAllByRole("gridcell", { hidden: true })).find(
      cell => cell.textContent === "20",
    )
    expect(day).toBeTruthy()
    await userEvent.click(day!.firstElementChild ?? day!)
    expect(setFilterValue).toHaveBeenLastCalledWith(
      new Date(2026, 9, 20).getTime(),
    )
  })
})
