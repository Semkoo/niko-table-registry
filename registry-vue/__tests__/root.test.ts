import { nextTick, ref, shallowRef } from "vue"
import { describe, expect, it, vi } from "vitest"
import { render } from "@testing-library/vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import { captured, columns, firstCells, mountTemplate, people } from "./helpers"

const TABLE = `
  <DataTableRoot :data="data" :columns="columns">
    <Capture />
    <DataTable><DataTableHeader /><DataTableBody /></DataTable>
  </DataTableRoot>`

describe("data", () => {
  it("renders a row per item and a header per column", () => {
    const { container, getByText } = mountTemplate(TABLE, () => ({
      data: people(3),
      columns,
    }))
    expect(firstCells(container)).toEqual([
      "Person 00",
      "Person 01",
      "Person 02",
    ])
    expect(getByText("Age").closest("th")).toBeTruthy()
  })

  it("follows push, splice, an index replace and a new array", async () => {
    const data = ref(people(3))
    const { container } = mountTemplate(TABLE, () => ({ data, columns }))

    data.value.push({ id: "x", name: "Pushed", age: 1 })
    await nextTick()
    expect(firstCells(container).at(-1)).toBe("Pushed")

    data.value.splice(0, 2)
    await nextTick()
    expect(firstCells(container)).toEqual(["Person 02", "Pushed"])

    data.value[0] = { id: "p2", name: "Replaced", age: 2 }
    await nextTick()
    expect(firstCells(container)).toEqual(["Replaced", "Pushed"])

    data.value = people(1)
    await nextTick()
    expect(firstCells(container)).toEqual(["Person 00"])
  })

  it.each([
    ["ref", ref],
    ["shallowRef", shallowRef],
  ])(
    "shows and sorts by a field edited in place once the array is copied (%s)",
    async (_, makeRef) => {
      const data = makeRef(people(3))
      const { container } = mountTemplate(
        `<DataTableRoot :data="data" :columns="columns" :config="{ enableSorting: true }"
           :initial-state="{ sorting: [{ id: 'name', desc: false }] }">
           <DataTable><DataTableBody /></DataTable>
         </DataTableRoot>`,
        () => ({ data, columns }),
      )
      data.value[0]!.name = "Zed"
      data.value = [...data.value]
      await nextTick()
      expect(firstCells(container)).toEqual(["Person 01", "Person 02", "Zed"])
    },
  )

  it("follows new columns", async () => {
    const cols = shallowRef(columns)
    const { container } = mountTemplate(TABLE, () => ({
      data: people(1),
      columns: cols,
    }))
    cols.value = [{ accessorKey: "age", header: "Years" }]
    await nextTick()
    expect(container.querySelector("th")?.textContent?.trim()).toBe("Years")
    expect(container.querySelectorAll("tbody td")).toHaveLength(1)
  })
})

describe("options", () => {
  it("passes other TanStack options on, and named props win", () => {
    mountTemplate(
      `<DataTableRoot :data="data" :columns="columns" :get-row-id="row => 'named-' + row.id"
         :options="{ meta: { hello: 1 }, getRowId: () => 'loose' }">
         <Capture />
       </DataTableRoot>`,
      () => ({ data: people(1), columns }),
    )
    expect(captured.table.options.meta).toEqual({ hello: 1 })
    expect(captured.table.getRowModel().rows[0]!.id).toBe("named-p0")
  })

  it("uses a ready-made table", () => {
    const { container } = mountTemplate(TABLE, () => ({
      data: people(2),
      columns,
    }))
    const { table } = captured
    const second = mountTemplate(
      `<DataTableRoot :table="table"><DataTable><DataTableBody /></DataTable></DataTableRoot>`,
      () => ({ table }),
    )
    expect(firstCells(second.container)).toEqual(firstCells(container))
  })

  it("says what is missing without data or columns", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {})
    expect(() => render(DataTableRoot)).toThrow(
      "DataTableRoot: Either provide a 'table' prop or both 'columns' and 'data' props",
    )
    vi.restoreAllMocks()
  })

  it("pieces outside the root say so", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {})
    expect(() => render(DataTableBody)).toThrow(
      "useDataTable must be used within DataTableRoot",
    )
    vi.restoreAllMocks()
  })
})

describe("row selection", () => {
  const SELECT = `
    <DataTableRoot :data="data" :columns="columns" :enable-row-selection="rule" @row-selection="onRows">
      <Capture /><Selectable /><DataTable><DataTableBody /></DataTable>
    </DataTableRoot>`

  it("reports the selected rows, once per change", async () => {
    const onRows = vi.fn()
    const { container } = mountTemplate(SELECT, () => ({
      data: people(3),
      columns,
      onRows,
      rule: undefined,
    }))
    captured.table.getRow("p1").toggleSelected()
    await nextTick()
    expect(onRows).toHaveBeenCalledTimes(1)
    expect(onRows.mock.calls[0]![0]).toMatchObject([{ id: "p1" }])
    expect(
      container.querySelector('[data-row-id="p1"]')?.getAttribute("data-state"),
    ).toBe("selected")
  })

  it("follows a per-row rule, and false turns it off", () => {
    const setup = (rule: unknown) => () => ({
      data: people(2),
      columns,
      onRows: () => {},
      rule,
    })
    mountTemplate(
      SELECT,
      setup((row: { id: string }) => row.id === "p1"),
    )
    expect(captured.table.getRow("p0").getCanSelect()).toBe(false)
    expect(captured.table.getRow("p1").getCanSelect()).toBe(true)
    mountTemplate(SELECT, setup(false))
    expect(captured.table.getRow("p1").getCanSelect()).toBe(false)
  })
})
