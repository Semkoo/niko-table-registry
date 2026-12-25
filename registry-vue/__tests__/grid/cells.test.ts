import { cleanup, fireEvent, screen } from "@testing-library/vue"
import { afterEach, describe, expect, it, vi } from "vitest"
import { nextTick } from "vue"
import { expectNamedList, mountTemplate } from "../helpers"
import {
  gridRows,
  mountGrid,
  rawOf,
  valid,
  type MountGridOptions,
} from "./grid-helpers"
import GridCellDisplay from "@/components/niko-table/grid/cells/GridCellDisplay.vue"
import GridCheckboxCell from "@/components/niko-table/grid/cells/GridCheckboxCell.vue"
import GridComboboxCell from "@/components/niko-table/grid/cells/GridComboboxCell.vue"
import GridDateCell from "@/components/niko-table/grid/cells/GridDateCell.vue"
import GridMarchingAnts from "@/components/niko-table/grid/cells/GridMarchingAnts.vue"
import GridNumberCell from "@/components/niko-table/grid/cells/GridNumberCell.vue"
import GridSelectCell from "@/components/niko-table/grid/cells/GridSelectCell.vue"

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const components = {
  GridCellDisplay,
  GridCheckboxCell,
  GridComboboxCell,
  GridDateCell,
  GridNumberCell,
  GridSelectCell,
}
const options = [
  { label: "Open", value: "open" },
  { label: "Done", value: "done" },
]
const mountOne = (
  cell: string,
  raw: string,
  extra: Partial<MountGridOptions> = {},
) =>
  mountGrid({
    ids: ["a"],
    rows: [{ id: "r0", a: valid(raw) }],
    cell,
    components,
    ...extra,
    setup: () => ({ options, ...extra.setup?.() }),
  })
const required = (cell: string) =>
  `<DataGridCell :row="row.original" column-id="a" required>${cell}</DataGridCell>`

describe("text", () => {
  it("is one button, on the right for numbers", () => {
    const { cell } = mountOne(
      `<GridNumberCell :resolve-cell="resolveCell" />`,
      "42",
    )
    const button = cell("r0:a").querySelector("button")!
    expect(button.childElementCount).toBe(0)
    expect(button.className).toMatch(/\btruncate\b/)
    expect(button.className).toMatch(/\btext-right\b/)
    expect(button.tabIndex).toBe(-1)
  })

  it("shows a format, and edits the value itself", async () => {
    const { text, edit, input } = mountOne(
      `<GridNumberCell :resolve-cell="resolveCell" :format="raw => '$' + raw" />`,
      "25",
    )
    expect(text("r0:a")).toBe("$25")
    await edit("r0:a")
    expect(input("r0:a")!.value).toBe("25")
    expect(input("r0:a")!.inputMode).toBe("decimal")
  })

  it("says it is required, only when it is", async () => {
    const text = `<GridTextCell :resolve-cell="resolveCell" />`
    const plain = mountOne(text, "x")
    await plain.edit("r0:a")
    expect(plain.input("r0:a")!.hasAttribute("aria-required")).toBe(false)
    cleanup()
    const { container } = mountOne(required(text), "x")
    await fireEvent.dblClick(
      container.querySelector("[data-cell] [data-cell]")!,
    )
    expect(
      container.querySelector("input")!.getAttribute("aria-required"),
    ).toBe("true")
  })

  it("says why it is wrong", async () => {
    const { cell } = mountOne(
      `<GridTextCell :resolve-cell="resolveCell" />`,
      "",
      {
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
      },
    )
    const button = cell("r0:a").querySelector("button")!
    expect(button.getAttribute("aria-invalid")).toBe("true")
    await fireEvent.focus(button)
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain("Not a price"),
    )
  })
})

describe("checkbox", () => {
  it.each([
    ["", "true"],
    [`:truthy="['Y']"`, "Y"],
  ])("with %s it saves %s", async (props, raw) => {
    const { grid } = mountOne(`<GridCheckboxCell ${props} />`, "")
    await fireEvent.click(screen.getByRole("checkbox"))
    expect(grid.rows[0]!.a).toEqual({ raw, value: raw, status: "valid" })
  })

  it("changes with Space and Enter, and opens no editor", async () => {
    const { click, press, grid } = mountOne("<GridCheckboxCell />", "true")
    await click("r0:a")
    await press(" ")
    expect(rawOf(grid.rows[0], "a")).toBe("false")
    await press("Enter")
    expect(rawOf(grid.rows[0], "a")).toBe("true")
    expect(grid.editingCell).toBe(null)
  })

  it("is as it was after a double-click", async () => {
    const { grid } = mountOne("<GridCheckboxCell />", "true")
    await fireEvent.click(screen.getByRole("checkbox"))
    await fireEvent.click(screen.getByRole("checkbox"))
    await fireEvent.dblClick(screen.getByRole("checkbox"))
    expect(rawOf(grid.rows[0], "a")).toBe("true")
  })

  it("says it is required", () => {
    mountOne(required("<GridCheckboxCell label='Paid' />"), "true")
    const box = screen.getByRole("checkbox", { name: "Paid" })
    expect(box.getAttribute("aria-required")).toBe("true")
  })
})

describe("a list", () => {
  const combobox = `<GridComboboxCell :options="options" placeholder="Pick one" />`

  it("searches with the key that opened it, and saves the picked option", async () => {
    const { click, press, grid, text } = mountOne(combobox, "", {
      rows: [{ id: "r0" }],
    })
    expect(text("r0:a")).toBe("Pick one")
    await click("r0:a")
    await press("d")
    const search = await screen.findByRole("combobox")
    expect((search as HTMLInputElement).value).toBe("d")
    expectNamedList(search)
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

  it("has no search box in GridSelectCell", async () => {
    const { edit } = mountOne(
      `<GridSelectCell :options="options" placeholder="Pick one" />`,
      "",
    )
    await edit("r0:a")
    await screen.findByRole("option", { name: "Open" })
    expect(screen.queryByRole("combobox")).toBeNull()
  })

  it("keeps a text that is no option, and says it is required", async () => {
    const { container } = mountOne(required(combobox), "", {
      rows: [
        {
          id: "r0",
          a: { raw: "Nope", value: null, status: "invalid", error: "Unknown" },
        },
      ],
    })
    expect(container.textContent).toContain("Nope")
    await fireEvent.dblClick(
      container.querySelector("[data-cell] [data-cell]")!,
    )
    expect(container.querySelector("[data-cell]")!.textContent).toContain(
      "Required",
    )
  })
})

describe("date", () => {
  it("opens on its month, saves the day and leaves out the ruled-out ones", async () => {
    const { edit, grid } = mountOne(
      `<GridDateCell :is-date-disabled="day => day.day === 20" />`,
      "2026-07-10",
    )
    await edit("r0:a")
    const day = (value: string) =>
      document.querySelector<HTMLElement>(
        `[data-reka-calendar-cell-trigger][data-value="${value}"]`,
      )
    await vi.waitFor(() => expect(day("2026-07-21")).not.toBeNull())
    expect(day("2026-07-20")!.hasAttribute("data-disabled")).toBe(true)
    await fireEvent.click(day("2026-07-21")!)
    await vi.waitFor(() => expect(grid.rows[0]!.a).toEqual(valid("2026-07-21")))
    expect(grid.editingCell).toBe(null)
  })

  it("opens for a text that is no date", async () => {
    const { edit, grid } = mountOne("<GridDateCell />", "2026-02-31")
    await edit("r0:a")
    await vi.waitFor(() =>
      expect(
        document.querySelector("[data-reka-calendar-cell-trigger]"),
      ).not.toBeNull(),
    )
    expect(grid.canUndo).toBe(false)
  })
})

describe("the moving outline", () => {
  const motion = (reduce: boolean) =>
    vi.spyOn(window, "matchMedia").mockImplementation(
      media =>
        ({
          matches: reduce && media.includes("reduce"),
          media,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList,
    )

  it.each([
    [true, 0],
    [false, 1],
  ])("with less motion %s it has %i animation", async (reduce, count) => {
    motion(reduce)
    const { container } = mountTemplate("<GridMarchingAnts />", undefined, {
      GridMarchingAnts,
    })
    await nextTick()
    expect(container.querySelector("rect")).not.toBeNull()
    expect(container.querySelectorAll("animate")).toHaveLength(count)
  })
})

it("gives a cell of your own what it needs", async () => {
  const { edit, press, click, grid } = mountGrid({ rows: gridRows(1) })
  await click("r0:a")
  await press("Enter")
  expect(grid.editingCell).toEqual({ rowId: "r0", columnId: "a" })
  await edit("r0:b")
  expect(grid.editingCell).toEqual({ rowId: "r0", columnId: "b" })
})
