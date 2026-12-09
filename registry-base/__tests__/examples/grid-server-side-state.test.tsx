/**
 * #413: the next chunk's offset counted locally added rows, so after adding
 * and saving a row the grid skipped a server row and later showed the new
 * row twice. Every server row must load exactly once.
 */
import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, test, vi } from "vitest"

import GridServerSideExample from "@/registry/bases/base/examples/niko-table/grid-server-side-state"

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

const ROW = 37
const tick = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })

test("add a row, save, then scroll: no skipped and no duplicate rows", async () => {
  const { container } = render(<GridServerSideExample />)
  await tick(500)

  const box = container.querySelector(
    '[data-slot="table-container"]',
  ) as HTMLElement
  let top = 0
  Object.defineProperty(box, "scrollTop", {
    configurable: true,
    get: () => top,
    set: (v: number) => {
      top = v
    },
  })
  const scrollTo = async (y: number) => {
    act(() => {
      top = y
      fireEvent.scroll(box)
    })
    await tick(0)
  }
  const renderedIds = () =>
    [...container.querySelectorAll("tbody tr")]
      .map(tr => tr.querySelector("[data-cell]")?.getAttribute("data-cell"))
      .filter((c): c is string => c != null)
      .map(c => c.slice(0, c.lastIndexOf(":")))
  const cell = (id: string) =>
    container.querySelector(`[data-cell="${id}"]`) as HTMLElement
  const typeInto = async (id: string, text: string) => {
    act(() => {
      fireEvent.mouseDown(cell(id), { button: 0 })
      fireEvent.mouseUp(window)
    })
    act(() => {
      fireEvent.keyDown(cell(id), { key: text[0] })
    })
    const input = cell(id).querySelector("input") as HTMLInputElement
    act(() => {
      fireEvent.change(input, { target: { value: text } })
    })
    act(() => {
      fireEvent.keyDown(input, { key: "Enter" })
    })
    await tick(0)
  }

  // Add one row; it lands after the 50 loaded rows.
  await act(async () => screen.getAllByText("Add row")[0]!.click())
  await scrollTo(51 * ROW)
  const newRow = renderedIds().find(id => !id.startsWith("emp-"))
  expect(newRow).toBeDefined()
  await typeInto(`${newRow}:name`, "New Person")
  await typeInto(`${newRow}:email`, "new@acme.io")
  await act(async () => screen.getByRole("button", { name: /Save/ }).click())
  await tick(700)
  expect(screen.getByText(/Saved 1 change/)).toBeTruthy()

  // Scroll to the end until every chunk has loaded.
  for (let i = 0; i < 20; i++) {
    await scrollTo(1_000_000)
    await tick(500)
  }
  expect(screen.getByText(/401 of 401 rows loaded/)).toBeTruthy()

  // Walk the list top to bottom: every server row once, no duplicates.
  const seen = new Set<string>()
  for (let y = 0; y <= 402 * ROW; y += 5 * ROW) {
    await scrollTo(y)
    // The jump back to the top shows stand-in rows; let them turn real.
    await tick(200)
    const ids = renderedIds()
    expect(new Set(ids).size).toBe(ids.length)
    ids.forEach(id => seen.add(id))
  }
  const missing = Array.from({ length: 400 }, (_, i) => `emp-${i + 1}`).filter(
    id => !seen.has(id),
  )
  expect(missing).toEqual([])
  expect(seen.size).toBe(401)
}, 30_000)
