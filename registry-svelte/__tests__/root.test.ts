import { render } from "@testing-library/svelte"
import { tick } from "svelte"
import { afterEach, describe, expect, it, vi } from "vitest"
import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
import GivenTable from "./fixtures/GivenTable.svelte"
import Table from "./fixtures/Table.svelte"
import { captured, columns, firstCells, headsOf, people } from "./helpers"
import { box, rawBox } from "./state.svelte"

afterEach(() => vi.restoreAllMocks())

describe("data", () => {
  it("renders a row per item and a header per column", () => {
    const { container } = render(Table, { root: { data: people(3), columns } })
    expect(firstCells(container)).toEqual([
      "Person 00",
      "Person 01",
      "Person 02",
    ])
    expect(headsOf(container)).toEqual(["Name", "Age"])
  })

  it("follows push, splice, an index replace and a new array", async () => {
    const data = box(people(3))
    const { container } = render(Table, {
      root: {
        get data() {
          return data.value
        },
        columns,
      },
    })

    data.value.push({ id: "x", name: "Pushed", age: 1 })
    await tick()
    expect(firstCells(container).at(-1)).toBe("Pushed")

    data.value.splice(0, 2)
    await tick()
    expect(firstCells(container)).toEqual(["Person 02", "Pushed"])

    data.value[0] = { id: "p2", name: "Replaced", age: 2 }
    await tick()
    expect(firstCells(container)).toEqual(["Replaced", "Pushed"])

    data.value = people(1)
    await tick()
    expect(firstCells(container)).toEqual(["Person 00"])
  })

  it.each([
    ["$state", box],
    ["$state.raw", rawBox],
  ])(
    "shows and sorts by a field edited in place once the array is copied (%s)",
    async (_, makeBox) => {
      const data = makeBox(people(3))
      const { container } = render(Table, {
        root: {
          get data() {
            return data.value
          },
          columns,
          initialState: { sorting: [{ id: "name", desc: false }] },
        },
      })
      data.value[0]!.name = "Zed"
      data.value = [...data.value]
      await tick()
      expect(firstCells(container)).toEqual(["Person 01", "Person 02", "Zed"])
    },
  )

  it("hands your own objects back, not copies", () => {
    const data = people(2)
    render(Table, { root: { data, columns } })
    expect(captured.table.getRowModel().rows[1]!.original).toBe(data[1])
  })

  it("follows new columns", async () => {
    const { container, rerender } = render(Table, {
      root: { data: people(1), columns },
    })
    await rerender({
      root: {
        data: people(1),
        columns: [{ accessorKey: "age", header: "Years" }],
      },
    })
    expect(headsOf(container)).toEqual(["Years"])
    expect(container.querySelectorAll("tbody td")).toHaveLength(1)
  })
})

describe("options", () => {
  it("passes other TanStack options on, and named props win", () => {
    const meta = { disableFlexFill: true }
    render(Table, {
      root: {
        data: people(1),
        columns,
        getRowId: row => `named-${row.id}`,
        options: { meta, getRowId: () => "loose" },
      },
    })
    expect(captured.table.options.meta).toEqual(meta)
    expect(captured.table.getRowModel().rows[0]!.id).toBe("named-p0")
  })

  it("takes TanStack options that `config` also has; `config` wins", () => {
    const options = {
      enableMultiSort: false,
      autoResetPageIndex: true,
      manualPagination: true,
      pageCount: 7,
    }
    const mount = (config: object) => {
      render(Table, { root: { data: people(25), columns, options, config } })
      return captured.table
    }
    const plain = mount({})
    expect(plain.options).toMatchObject(options)
    expect(plain.getPageCount()).toBe(7)
    const ruled = mount({ enableMultiSort: true, pageCount: 9 })
    expect(ruled.options).toMatchObject({
      enableMultiSort: true,
      manualPagination: true,
    })
    expect(ruled.getPageCount()).toBe(9)
  })

  it("an option that is removed goes back to TanStack's default", async () => {
    const root = { data: people(1), columns }
    const { rerender } = render(Table, {
      root: {
        ...root,
        options: {
          meta: { disableFlexFill: true },
          isMultiSortEvent: () => true,
        },
      },
    })
    const { table } = captured
    expect(table.options.isMultiSortEvent!({})).toBe(true)
    await rerender({ root })
    expect(table.options.meta).toBeUndefined()
    expect(table.options.isMultiSortEvent!({ shiftKey: true })).toBe(true)
    expect(table.options.isMultiSortEvent!({ shiftKey: false })).toBe(false)
  })

  it("the checkbox column follows a pinned nested column", () => {
    render(Table, {
      root: {
        data: people(1),
        columns: [
          { id: "select", header: "Select" },
          { accessorKey: "name.length", header: "Length" },
          { accessorKey: "age", header: "Age" },
        ],
        initialState: { columnPinning: { start: ["name_length"], end: [] } },
      },
    })
    expect(captured.table.atoms.columnPinning.get().start).toEqual([
      "select",
      "name_length",
    ])
  })

  it("uses a ready-made table, and says that another one needs a key", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    const { container } = render(Table, { root: { data: people(2), columns } })
    const { table } = captured
    const second = render(GivenTable, { table })
    expect(firstCells(second.container)).toEqual(firstCells(container))
    expect(warn).not.toHaveBeenCalled()

    render(Table, { root: { data: people(1), columns } })
    await second.rerender({ table: captured.table })
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("{#key"))
  })

  it("says what is missing without data or columns", () => {
    expect(() => render(DataTableRoot)).toThrow(
      "DataTableRoot: Either provide a 'table' prop or both 'columns' and 'data' props",
    )
  })

  it("pieces outside the root say so", () => {
    expect(() => render(DataTableBody)).toThrow(
      "useDataTable must be used within DataTableRoot",
    )
  })
})

describe("row selection", () => {
  const needs = { enableRowSelection: true }

  it("reports the selected rows, once per change", async () => {
    const onRowSelection = vi.fn()
    const { container } = render(Table, {
      root: { data: people(3), columns, onRowSelection },
      needs,
    })
    captured.table.getRow("p1").toggleSelected()
    await tick()
    expect(onRowSelection).toHaveBeenCalledTimes(1)
    expect(onRowSelection.mock.calls[0]![0]).toMatchObject([{ id: "p1" }])
    expect(
      container.querySelector('[data-row-id="p1"]')?.getAttribute("data-state"),
    ).toBe("selected")
  })

  it("follows a per-row rule, and false turns it off", () => {
    render(Table, {
      root: {
        data: people(2),
        columns,
        enableRowSelection: row => row.id === "p1",
      },
      needs,
    })
    expect(captured.table.getRow("p0").getCanSelect()).toBe(false)
    expect(captured.table.getRow("p1").getCanSelect()).toBe(true)
    render(Table, {
      root: { data: people(2), columns, enableRowSelection: false },
      needs,
    })
    expect(captured.table.getRow("p1").getCanSelect()).toBe(false)
  })
})
