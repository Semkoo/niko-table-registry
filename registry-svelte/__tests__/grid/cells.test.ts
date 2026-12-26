import { fireEvent, render, screen } from "@testing-library/svelte"
import { prefersReducedMotion } from "svelte/motion"
import { afterEach, describe, expect, it, vi } from "vitest"
import { expectNamedList, scrollsOnOpen } from "../helpers"
import {
  gridRows,
  mountGrid,
  piece,
  rawOf,
  resolveCell,
  valid,
  type MountGridOptions,
} from "./grid-helpers"
import GridCheckboxCell from "#lib/components/niko-table/grid/cells/grid-checkbox-cell.svelte"
import GridComboboxCell from "#lib/components/niko-table/grid/cells/grid-combobox-cell.svelte"
import GridDateCell from "#lib/components/niko-table/grid/cells/grid-date-cell.svelte"
import GridMarchingAnts from "#lib/components/niko-table/grid/cells/grid-marching-ants.svelte"
import GridNumberCell from "#lib/components/niko-table/grid/cells/grid-number-cell.svelte"
import GridSelectCell from "#lib/components/niko-table/grid/cells/grid-select-cell.svelte"
import GridTextCell from "#lib/components/niko-table/grid/cells/grid-text-cell.svelte"

afterEach(() => void vi.restoreAllMocks())

const options = [
  { label: "Open", value: "open" },
  { label: "Done", value: "done" },
]
const mountOne = (
  cell: MountGridOptions["cell"],
  raw: string,
  extra: MountGridOptions = {},
) =>
  mountGrid({ ids: ["a"], rows: [{ id: "r0", a: valid(raw) }], cell, ...extra })

it("opens a list where two options have the same value", async () => {
  const { edit } = mountOne(
    piece(GridSelectCell, {
      options: [...options, options[0]!],
      placeholder: "Pick",
    }),
    "",
  )
  await edit("r0:a")
  await vi.waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(2))
})

const textCell = piece(GridTextCell, { resolveCell })

describe("text", () => {
  it("is one button, on the right for numbers", () => {
    const { cell } = mountOne(piece(GridNumberCell, { resolveCell }), "42")
    const button = cell("r0:a").querySelector("button")!
    expect(button.childElementCount).toBe(0)
    expect(button.className).toMatch(/\btruncate\b/)
    expect(button.className).toMatch(/\btext-right\b/)
    expect(button.tabIndex).toBe(-1)
  })

  it("shows a format, and edits the value itself", async () => {
    const { text, edit, input } = mountOne(
      piece(GridNumberCell, { resolveCell, format: raw => "$" + raw }),
      "25",
    )
    expect(text("r0:a")).toBe("$25")
    await edit("r0:a")
    expect(input("r0:a")!.value).toBe("25")
    expect(input("r0:a")!.inputMode).toBe("decimal")
  })

  it("says it is required, only when it is", async () => {
    const plain = mountOne(textCell, "x")
    await plain.edit("r0:a")
    expect(plain.input("r0:a")!.hasAttribute("aria-required")).toBe(false)
    plain.unmount()
    const { edit, input } = mountOne(textCell, "x", { required: true })
    await edit("r0:a")
    expect(input("r0:a")!.getAttribute("aria-required")).toBe("true")
  })

  it("says why it is wrong", async () => {
    const { cell } = mountOne(textCell, "", {
      rows: [
        {
          id: "r0",
          a: {
            raw: "x",
            value: null,
            status: "invalid",
            error: "Not a price",
          },
        },
      ],
    })
    const button = cell("r0:a").querySelector("button")!
    await fireEvent.pointerMove(button, { pointerType: "mouse" })
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain("Not a price"),
    )
  })
})

describe("checkbox", () => {
  it.each([
    [undefined, "true"],
    [["Y"], "Y"],
  ])("with %s it saves %s", async (truthy, raw) => {
    const { grid } = mountOne(piece(GridCheckboxCell, { truthy }), "")
    await fireEvent.click(screen.getByRole("checkbox"))
    expect(grid.rows[0]!.a).toEqual({ raw, value: raw, status: "valid" })
  })

  it("changes with Space and Enter, and opens no editor", async () => {
    const { click, press, grid } = mountOne(piece(GridCheckboxCell), "true")
    await click("r0:a")
    await press(" ")
    expect(rawOf(grid.rows[0], "a")).toBe("false")
    await press("Enter")
    expect(rawOf(grid.rows[0], "a")).toBe("true")
    expect(grid.editingCell).toBe(null)
  })

  it("is as it was after a double-click", async () => {
    const { grid } = mountOne(piece(GridCheckboxCell), "true")
    await fireEvent.click(screen.getByRole("checkbox"))
    await fireEvent.click(screen.getByRole("checkbox"))
    await fireEvent.dblClick(screen.getByRole("checkbox"))
    expect(rawOf(grid.rows[0], "a")).toBe("true")
  })

  it("says it is required", () => {
    mountOne(piece(GridCheckboxCell, { label: "Paid" }), "true", {
      required: true,
    })
    const box = screen.getByRole("checkbox", { name: "Paid" })
    expect(box.getAttribute("aria-required")).toBe("true")
  })
})

describe("a list", () => {
  const combobox = piece(GridComboboxCell, { options, placeholder: "Pick one" })

  it("searches with the key that opened it, and saves the picked option", async () => {
    const { click, press, grid, text } = mountOne(combobox, "", {
      rows: [{ id: "r0" }],
    })
    expect(text("r0:a")).toBe("Pick one")
    await click("r0:a")
    await press("d")
    const search = await screen.findByRole("combobox")
    expect((search as HTMLInputElement).value).toBe("d")
    expectNamedList(search, "Search…")
    await vi.waitFor(() =>
      expect(screen.getAllByRole("option")).toHaveLength(1),
    )
    await fireEvent.click(screen.getByRole("option", { name: "Done" }))
    await vi.waitFor(() =>
      expect(grid.rows[0]!.a).toEqual({
        raw: "Done",
        value: "done",
        status: "valid",
      }),
    )
    expect(grid.editingCell).toBe(null)
    expect(text("r0:a")).toBe("Done")
  })

  it("makes no undo step for the same choice", async () => {
    const { edit, grid } = mountOne(combobox, "", {
      rows: [{ id: "r0", a: { raw: "Open", value: "open", status: "valid" } }],
    })
    await edit("r0:a")
    await fireEvent.click(await screen.findByRole("option", { name: "Open" }))
    await vi.waitFor(() => expect(grid.editingCell).toBe(null))
    expect(grid.canUndo).toBe(false)
  })

  it("has no search box in GridSelectCell, but works by keyboard", async () => {
    const { click, press, grid, cell } = mountOne(
      piece(GridSelectCell, { options, placeholder: "Pick one" }),
      "",
      { rows: [{ id: "r0", a: valid("open") }] },
    )
    await click("r0:a")
    // The page would jump: the popover has no place yet.
    expect(await scrollsOnOpen(() => press("Enter"))).toBe(false)
    const picked = await screen.findByRole("option", { name: "Open" })
    expect(picked.getAttribute("aria-selected")).toBe("true")
    expect(screen.queryByRole("combobox")).toBeNull()
    const list = screen.getByRole("listbox")
    expect(document.activeElement).toBe(list)
    expect(list.getAttribute("aria-activedescendant")).toBe(picked.id)
    await fireEvent.keyDown(list, { key: "ArrowDown" })
    const next = screen.getByRole("option", { name: "Done" })
    expect(list.getAttribute("aria-activedescendant")).toBe(next.id)
    await fireEvent.keyDown(list, { key: "Enter" })
    expect(rawOf(grid.rows[0], "a")).toBe("Done")
    expect(cell("r0:a").contains(document.activeElement)).toBe(true)
  })

  it("keeps a text that is no option, and says it is required", async () => {
    const { container, edit, text } = mountOne(combobox, "", {
      required: true,
      rows: [
        {
          id: "r0",
          a: { raw: "Nope", value: null, status: "invalid", error: "Unknown" },
        },
      ],
    })
    expect(container.textContent).toContain("Nope")
    await edit("r0:a")
    expect(text("r0:a")).toContain("Required")
  })
})

describe("date", () => {
  it("opens on its month, saves the day and leaves out the ruled-out ones", async () => {
    const { edit, grid } = mountOne(
      piece(GridDateCell, { isDateDisabled: day => day.day === 20 }),
      "2026-07-10",
    )
    await edit("r0:a")
    const day = (value: string) =>
      document.querySelector<HTMLElement>(
        `[data-bits-day][data-value="${value}"]`,
      )
    await vi.waitFor(() => expect(day("2026-07-21")).not.toBeNull())
    expect(day("2026-07-20")!.hasAttribute("data-disabled")).toBe(true)
    // The arrow keys go from day to day at once.
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(day("2026-07-10")),
    )
    await fireEvent.click(day("2026-07-21")!)
    await vi.waitFor(() => expect(grid.rows[0]!.a).toEqual(valid("2026-07-21")))
    expect(grid.editingCell).toBe(null)
  })

  it("opens for a text that is no date", async () => {
    const { edit, grid } = mountOne(piece(GridDateCell), "2026-02-31")
    await edit("r0:a")
    await vi.waitFor(() =>
      expect(document.querySelector("[data-bits-day]")).not.toBeNull(),
    )
    expect(grid.canUndo).toBe(false)
  })
})

describe("the moving outline", () => {
  it.each([
    [true, 0],
    [false, 1],
  ])("with less motion %s it has %i animation", (reduce, count) => {
    vi.spyOn(prefersReducedMotion, "current", "get").mockReturnValue(reduce)
    const { container } = render(GridMarchingAnts)
    expect(container.querySelector("rect")).not.toBeNull()
    expect(container.querySelectorAll("animate")).toHaveLength(count)
  })
})

it("opens one editor at a time", async () => {
  const { edit, press, click, grid } = mountGrid({ rows: gridRows(1) })
  await click("r0:a")
  await press("Enter")
  expect(grid.editingCell).toEqual({ rowId: "r0", columnId: "a" })
  await edit("r0:b")
  expect(grid.editingCell).toEqual({ rowId: "r0", columnId: "b" })
})
