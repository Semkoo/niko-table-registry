/**
 * The server grid example must load every server row exactly once.
 * #413: the next chunk's offset counted locally added rows.
 * #444: a chunk requested while a Save deleted a row skipped a server row.
 * Each test imports a fresh module, so its mock database starts at 400 rows.
 */
import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, test, vi } from "vitest"

beforeEach(() => {
  vi.useFakeTimers()
  vi.resetModules()
})
afterEach(() => vi.useRealTimers())

const ROW = 37
const tick = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })

async function setup() {
  const { default: GridServerSideExample } =
    await import("@/registry/bases/base/examples/niko-table/grid-server-side-state")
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
  const selectCell = (id: string) =>
    act(() => {
      fireEvent.mouseDown(cell(id), { button: 0 })
      fireEvent.mouseUp(window)
    })
  const typeInto = async (id: string, text: string) => {
    selectCell(id)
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
  const save = () =>
    act(async () => screen.getByRole("button", { name: /Save/ }).click())

  const loadAll = async () => {
    for (let i = 0; i < 20; i++) {
      await scrollTo(1_000_000)
      await tick(500)
    }
  }
  /** Walks the list top to bottom; fails on a duplicate id in one view. */
  const allIds = async (rows: number) => {
    const seen = new Set<string>()
    for (let y = 0; y <= (rows + 1) * ROW; y += 5 * ROW) {
      await scrollTo(y)
      const ids = renderedIds()
      expect(new Set(ids).size).toBe(ids.length)
      ids.forEach(id => seen.add(id))
    }
    return seen
  }
  return {
    container,
    scrollTo,
    renderedIds,
    cell,
    selectCell,
    typeInto,
    save,
    loadAll,
    allIds,
  }
}

const serverIds = (except: string[] = []) =>
  Array.from({ length: 400 }, (_, i) => `emp-${i + 1}`).filter(
    id => !except.includes(id),
  )

test("add a row, save, then scroll: no skipped and no duplicate rows", async () => {
  const g = await setup()

  // Add one row; it lands after the 50 loaded rows.
  await act(async () => screen.getAllByText("Add row")[0]!.click())
  await g.scrollTo(51 * ROW)
  const newRow = g.renderedIds().find(id => !id.startsWith("emp-"))
  expect(newRow).toBeDefined()
  await g.typeInto(`${newRow}:name`, "New Person")
  await g.typeInto(`${newRow}:email`, "new@acme.io")
  // #444: Save waits while a chunk loads (scrolling there requested one).
  expect(document.body.textContent).toMatch(/Loading more rows/)
  const saveButton = screen.getByRole("button", { name: /Save/ })
  expect((saveButton as HTMLButtonElement).disabled).toBe(true)
  await tick(500)
  expect((saveButton as HTMLButtonElement).disabled).toBe(false)
  await g.save()
  await tick(700)
  expect(screen.getByText(/Saved 1 change/)).toBeTruthy()

  await g.loadAll()
  expect(screen.getByText(/401 of 401 rows loaded/)).toBeTruthy()
  const seen = await g.allIds(401)
  expect(serverIds().filter(id => !seen.has(id))).toEqual([])
  expect(seen.size).toBe(401)
}, 30_000)

test("a chunk requested while a delete is saving still loads every row once", async () => {
  const g = await setup()

  // Delete emp-1 through the row menu, then save (the server commits at 600ms).
  g.selectCell("emp-1:name")
  act(() => {
    fireEvent.contextMenu(g.cell("emp-1:name"))
  })
  await tick(0)
  await act(async () =>
    screen.getByRole("menuitem", { name: /Delete/ }).click(),
  )
  await g.save()

  // Ask for the next chunk mid-save: on main its offset (50) was taken before
  // the delete committed, so the page skipped emp-51.
  await tick(300)
  await g.scrollTo(1_000_000)
  await tick(800)
  expect(screen.getByText(/Saved 1 change/)).toBeTruthy()

  await g.loadAll()
  expect(document.body.textContent).toMatch(/399 of 399 rows loaded/)
  const seen = await g.allIds(399)
  expect(serverIds(["emp-1"]).filter(id => !seen.has(id))).toEqual([])
  expect(seen.has("emp-1")).toBe(false)
  expect(seen.size).toBe(399)
}, 30_000)

test("an unsaved delete stays deleted when the next chunk loads (#498)", async () => {
  const g = await setup()
  g.selectCell("emp-2:name")
  act(() => {
    fireEvent.contextMenu(g.cell("emp-2:name"))
  })
  await tick(0)
  await act(async () =>
    screen.getByRole("menuitem", { name: /Delete/ }).click(),
  )

  await g.scrollTo(1_000_000)
  await tick(500)
  await g.scrollTo(0)
  expect(g.renderedIds()).toContain("emp-3")
  expect(g.renderedIds()).not.toContain("emp-2")

  await tick(500) // Save waits for a chunk still loading
  await g.save()
  await tick(700)
  expect(screen.getByText(/Saved 1 change/)).toBeTruthy()
}, 30_000)

test("edits stay unsaved when only edited and deleted rows are left after a save", async () => {
  const g = await setup()
  // The server rejects a row without a name.
  g.selectCell("emp-1:name")
  act(() => {
    fireEvent.keyDown(g.cell("emp-1:name"), { key: "Delete" })
  })
  await tick(0)
  await g.save()

  // While it saves, delete every other loaded row.
  await tick(100)
  g.selectCell("emp-2:name")
  await g.scrollTo(50 * ROW)
  act(() => {
    fireEvent.mouseDown(g.cell("emp-50:name"), { button: 0, shiftKey: true })
    fireEvent.mouseUp(window)
  })
  act(() => {
    fireEvent.contextMenu(g.cell("emp-50:name"))
  })
  await tick(0)
  await act(async () =>
    screen.getByRole("menuitem", { name: /Delete/ }).click(),
  )
  await tick(700)
  expect(screen.getByText("50 unsaved rows")).toBeTruthy()
}, 30_000)

test("a save that gets no answer keeps the changes and can be tried again", async () => {
  const g = await setup()
  await g.typeInto("emp-1:name", "Ada Lovelace")

  // The mock server waits 600ms. Throwing there rejects its promise.
  const wait = globalThis.setTimeout
  const offline = vi.spyOn(globalThis, "setTimeout").mockImplementation(((
    run: () => void,
    ms?: number,
  ) => {
    if (ms === 600) throw new Error("offline")
    return wait(run, ms)
  }) as typeof setTimeout)
  await g.save()
  offline.mockRestore()

  expect(document.body.textContent).toMatch(/Your changes are still here/)
  expect(document.body.textContent).toMatch(/1 unsaved row/)
  const saveButton = screen.getByRole("button", { name: /Save/ })
  expect((saveButton as HTMLButtonElement).disabled).toBe(false)

  await g.save()
  await tick(700)
  expect(document.body.textContent).toMatch(/Saved 1 change/)
  expect(g.cell("emp-1:name").textContent).toContain("Ada Lovelace")
}, 30_000)
