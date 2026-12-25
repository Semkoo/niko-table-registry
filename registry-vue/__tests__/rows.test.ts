import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent } from "@testing-library/vue"
import { defineComponent, h, nextTick, ref } from "vue"
import type { ExpandedState, RowSelectionState } from "@tanstack/vue-table"
import DataTableGroupedRows from "@/components/niko-table/components/DataTableGroupedRows.vue"
import { useDataTableGroupRow } from "@/components/niko-table/lib/grouped-rows"
import {
  useDataTable,
  useDataTableFlash,
  useDataTableScroll,
} from "@/components/niko-table/lib/use-data-table"
import type { DataTableColumns } from "@/components/niko-table/types"
import {
  captured,
  columns,
  firstCells,
  mountTemplate,
  people,
  type Person,
} from "./helpers"

const rowOf = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`tr[data-row-id="${id}"]`)!

const expandColumn = (): DataTableColumns<Person> => [
  {
    id: "expand",
    header: () => null,
    cell: ({ row }) =>
      row.getCanExpand()
        ? h("button", { onClick: () => row.toggleExpanded() }, "open")
        : null,
  },
  ...columns,
]

describe("row expansion", () => {
  const table = `
    <DataTableRoot
      v-model:expanded="expanded" :data="data" :columns="columns"
      :get-row-can-expand="row => row.original.id !== 'p1'"
    >
      <template #expanded="{ row }"><p class="details">About {{ row.original.name }}</p></template>
      <DataTable><DataTableHeader /><DataTableBody /></DataTable>
    </DataTableRoot>`

  it("shows the content under an open row, across every column", async () => {
    const expanded = ref<ExpandedState>({})
    const { container, getAllByText } = mountTemplate(table, () => ({
      data: people(3),
      columns: expandColumn(),
      expanded,
    }))
    // The rule says the second row does not open.
    expect(getAllByText("open")).toHaveLength(2)

    await fireEvent.click(getAllByText("open")[1]!)
    expect(expanded.value).toEqual({ p2: true })
    const row = rowOf(container, "p2")
    expect(row.dataset.expanded).toBe("true")
    const content = row.nextElementSibling!
    expect(content.getAttribute("data-slot")).toBe("datatable-expanded-row")
    expect(content.querySelector("td")!.colSpan).toBe(3)
    expect(content.textContent).toBe("About Person 02")

    expanded.value = {}
    await nextTick()
    expect(container.querySelector(".details")).toBeNull()
  })

  it("redraws the content when the data changes in place", async () => {
    const data = ref(people(1))
    const { container } = mountTemplate(table, () => ({
      data,
      columns: expandColumn(),
      expanded: ref({ p0: true }),
    }))
    data.value[0]!.name = "Renamed"
    data.value = [...data.value]
    await nextTick()
    expect(container.querySelector(".details")!.textContent).toBe(
      "About Renamed",
    )
  })

  it("redraws only that row", async () => {
    const drawn: string[] = []
    const { getAllByText } = mountTemplate(table, () => ({
      data: people(5),
      expanded: ref({}),
      columns: [
        ...expandColumn(),
        {
          id: "plain",
          cell: ({ row }) => {
            drawn.push(row.id)
            return row.id
          },
        },
      ] satisfies DataTableColumns<Person>,
    }))
    const updated = watchRows()
    drawn.length = 0
    await fireEvent.click(getAllByText("open")[0]!)
    expect(drawn).toEqual([])
    expect(updated()).toEqual(["p0"])
  })
})

/** The rows whose `<tr>` changes from now on. */
function watchRows() {
  const seen = new Set<string>()
  const note = (records: MutationRecord[]) => {
    for (const { target } of records) {
      const row = (target as Element).closest?.("tr[data-row-id]")
      if (row) seen.add((row as HTMLElement).dataset.rowId!)
    }
  }
  const observer = new MutationObserver(note)
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
  })
  return () => {
    note(observer.takeRecords())
    return [...seen]
  }
}

it("opens every row with only the #expanded slot", async () => {
  const { container } = mountTemplate(
    `<DataTableRoot :data="data" :columns="columns">
      <template #expanded="{ row }">{{ row.id }}</template>
      <Capture /><DataTable><DataTableBody /></DataTable>
    </DataTableRoot>`,
    () => ({ data: people(2), columns }),
  )
  expect(captured.table.getRow("p1").getCanExpand()).toBe(true)
  captured.table.toggleAllRowsExpanded(true)
  await nextTick()
  expect(container.querySelectorAll("tbody tr")).toHaveLength(4)
})

describe("a tree", () => {
  type Node = { id: string; name: string; subRows?: Node[] }
  const nodes: Node[] = [
    { id: "a", name: "A", subRows: [{ id: "a1", name: "A1" }] },
    { id: "b", name: "B" },
  ]

  it("shows sub-rows of open rows, and keeps the parents' own cells", async () => {
    const { container } = mountTemplate(
      `<DataTableRoot
        :data="data" :columns="columns" :config="{ enableExpanding: true }"
        :get-sub-rows="row => row.subRows"
      >
        <Capture />
        <DataTable><DataTableBody /></DataTable>
      </DataTableRoot>`,
      () => ({
        data: nodes,
        columns: [
          {
            accessorKey: "name",
            cell: ({ row }: { row: { original: Node } }) =>
              `* ${row.original.name}`,
          },
        ],
      }),
    )
    expect(firstCells(container)).toEqual(["* A", "* B"])
    captured.table.toggleAllRowsExpanded(true)
    await nextTick()
    expect(firstCells(container)).toEqual(["* A", "* A1", "* B"])
    // No `#expanded`, so nothing extra under an open row.
    expect(container.querySelectorAll("tbody tr")).toHaveLength(3)
  })
})

describe("grouping", () => {
  type Sale = { id: string; region: string; city: string; total: number }
  const sales: Sale[] = [
    { id: "1", region: "EU", city: "Paris", total: 1 },
    { id: "2", region: "EU", city: "Paris", total: 2 },
    { id: "3", region: "EU", city: "Rome", total: 4 },
    { id: "4", region: "US", city: "Reno", total: 8 },
  ]
  const saleColumns: DataTableColumns<Sale> = [
    { accessorKey: "region" },
    { accessorKey: "city" },
    {
      accessorKey: "total",
      aggregationFn: "sum",
      aggregatedCell: ({ getValue }) => `sum ${getValue()}`,
    },
  ]
  const mountGroups = (body: string, setup = {}, components = {}) =>
    mountTemplate(
      `<DataTableRoot :data="data" :columns="columns" v-model:grouping="grouping" v-model:expanded="expanded">
        <DataTable><DataTableBody @row-click="clicked">${body}</DataTableBody></DataTable>
      </DataTableRoot>`,
      () => ({
        data: sales,
        columns: saleColumns,
        grouping: ref(["region"]),
        expanded: ref({}),
        clicked: () => {},
        ...setup,
      }),
      { DataTableGroupedRows, ...components },
    )

  it("draws a group's row, and opens it by button or by row", async () => {
    const clicked = vi.fn()
    const { container, getByRole } = mountGroups("<DataTableGroupedRows />", {
      clicked,
    })
    const rows = () => [...container.querySelectorAll("tbody tr")]
    expect(rows().map(row => row.getAttribute("data-row-type"))).toEqual([
      "grouped",
      "grouped",
    ])
    expect(rows()[0]!.textContent).toContain("EU")
    expect(rows()[0]!.textContent).toContain("· 3 rows")
    expect(rows()[0]!.textContent).toContain("sum 7")
    expect(rows()[1]!.textContent).toContain("· 1 row")

    await fireEvent.click(getByRole("button", { name: "Expand the EU group" }))
    expect(rows()).toHaveLength(5)
    getByRole("button", { name: "Collapse the EU group" })
    await fireEvent.click(rows()[0]!.querySelector("td:last-child")!)
    expect(rows()).toHaveLength(2)
    expect(clicked).not.toHaveBeenCalled()
  })

  it("draws totals and a group's row in slots", async () => {
    const { container, getByRole } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns" :initial-state="{ grouping: ['region'] }">
        <template #total-aggregated="{ getValue }">= {{ getValue() }}</template>
        <DataTable><DataTableBody>
          <DataTableGroupedRows
            :enabled-for="row => row.id !== 'region:US'"
            v-slot="{ groupLabel, count, isExpanded, toggle }"
          >
            <td><button @click="toggle">{{ groupLabel }} {{ count }} {{ isExpanded }}</button></td>
          </DataTableGroupedRows>
        </DataTableBody></DataTable>
      </DataTableRoot>`,
      () => ({ data: sales, columns: saleColumns }),
      { DataTableGroupedRows },
    )
    const [eu, us] = container.querySelectorAll("tbody tr")
    expect(us!.lastElementChild!.textContent).toBe("= 8")
    expect(eu!.textContent).toBe("EU 3 false")
    await fireEvent.click(getByRole("button", { name: /^EU/ }))
    expect(eu!.textContent).toBe("EU 3 true")
  })

  it("counts the rows in sub-groups, not the sub-groups", () => {
    const { container } = mountGroups("<DataTableGroupedRows />", {
      grouping: ref(["region", "city"]),
    })
    expect(container.querySelector("tbody tr")!.textContent).toContain(
      "· 3 rows",
    )
  })

  it("draws your own row, which reads its group", async () => {
    const Mine = defineComponent({
      setup() {
        const group = useDataTableGroupRow<Sale>()
        return () =>
          h(
            "td",
            { colspan: 3 },
            `${group.groupLabel}/${group.count}/${group.isExpanded}`,
          )
      },
    })
    const { container } = mountGroups(
      `<DataTableGroupedRows :enabled-for="row => row.groupingValue !== 'US'"><Mine /></DataTableGroupedRows>`,
      {},
      { Mine },
    )
    const text = () =>
      [...container.querySelectorAll("tbody tr")].map(row => row.textContent)
    expect(text()[0]).toBe("EU/3/false")
    expect(text()[1]).toContain("· 1 row")
    await fireEvent.click(container.querySelector("tbody tr")!)
    expect(text()[0]).toBe("EU/3/true")
  })

  it("says what is wrong outside a group row", () => {
    expect(() =>
      mountTemplate("<Mine />", undefined, {
        Mine: defineComponent({
          setup() {
            useDataTableGroupRow()
          },
          template: "",
        }),
      }),
    ).toThrow(/must be used inside <DataTableGroupedRows>/)
  })

  it("groups in the cells when no group row is nested", async () => {
    const { container, getAllByRole } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns" :config="{ enableGrouping: true }" :initial-state="{ grouping: ['region'] }">
        <DataTable><DataTableBody /></DataTable>
      </DataTableRoot>`,
      () => ({ data: sales, columns: saleColumns }),
    )
    await fireEvent.click(getAllByRole("button", { name: "Expand group" })[0]!)
    const text = [...container.querySelectorAll("tbody tr")].map(row =>
      [...row.querySelectorAll("td")].map(td => td.textContent!.trim()),
    )
    expect(text).toEqual([
      ["EU (3)", "", "sum 7"],
      ["", "Paris", "1"],
      ["", "Paris", "2"],
      ["", "Rome", "4"],
      ["US (1)", "", "sum 8"],
    ])
  })
})

describe("selection", () => {
  it("redraws no other row's plain cells, with inline functions too", async () => {
    const drawn: string[] = []
    const { container } = mountTemplate(
      `<DataTableRoot
        v-model:row-selection="selection" :data="data" :columns="columns"
        :get-row-id="row => row.id" :get-sub-rows="() => undefined"
        :get-row-can-expand="() => false" :enable-row-selection="true"
      >
        <Selectable />{{ Object.keys(selection).length }}
        <DataTable><DataTableHeader /><DataTableBody /></DataTable>
      </DataTableRoot>`,
      () => ({
        data: people(5),
        selection: ref<RowSelectionState>({}),
        columns: [
          {
            id: "pick",
            cell: ({ row }) =>
              h("button", { onClick: () => row.toggleSelected() }, "pick"),
          },
          {
            id: "plain",
            cell: ({ row }) => {
              drawn.push(row.id)
              return row.id
            },
          },
        ] satisfies DataTableColumns<Person>,
      }),
    )
    drawn.length = 0
    const updated = watchRows()
    await fireEvent.click(rowOf(container, "p2").querySelector("button")!)
    expect(rowOf(container, "p2").dataset.state).toBe("selected")
    expect(drawn).toEqual([])
    expect(updated()).toEqual(["p2"])
  })
})

describe("flash and scroll", () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  let api: ReturnType<typeof useDataTableFlash> &
    ReturnType<typeof useDataTableScroll> & {
      register: ReturnType<typeof useDataTable>["registerRowScroller"]
    }
  const Api = defineComponent({
    setup() {
      api = {
        ...useDataTableFlash(),
        ...useDataTableScroll(),
        register: useDataTable().registerRowScroller,
      }
      return () => null
    },
  })
  const mountFlash = () =>
    mountTemplate(
      `<DataTableRoot :data="data" :columns="columns">
        <Api /><DataTable><DataTableBody /></DataTable>
      </DataTableRoot>`,
      () => ({ data: people(3), columns }),
      { Api },
    )
  const flashed = (container: Element) =>
    [...container.querySelectorAll<HTMLElement>("[data-flash]")].map(
      cell =>
        `${cell.closest("tr")!.dataset.rowId}.${cell.getAttribute("data-col-id")}`,
    )

  it("flashes rows and cells, then stops", async () => {
    const { container } = mountFlash()
    api.flashRows(["p0"])
    api.flashCells([{ rowId: "p2", columnId: "age" }], { durationMs: 100 })
    await nextTick()
    expect(flashed(container)).toEqual(["p0.name", "p0.age", "p2.age"])
    await vi.advanceTimersByTimeAsync(100)
    expect(flashed(container)).toEqual(["p0.name", "p0.age"])
    await vi.advanceTimersByTimeAsync(1300)
    expect(flashed(container)).toEqual([])
  })

  it("keeps the full time of a newer flash, and its own copy of the list", async () => {
    const { container } = mountFlash()
    const ids = ["p0", "p1"]
    api.flashRows(ids, { durationMs: 100 })
    ids.length = 0
    await vi.advanceTimersByTimeAsync(60)
    api.flashRows(["p0"], { durationMs: 100 })
    await vi.advanceTimersByTimeAsync(60)
    expect(flashed(container)).toEqual(["p0.name", "p0.age"])
    await vi.advanceTimersByTimeAsync(40)
    expect(flashed(container)).toEqual([])
  })

  it("scrolls the first row there is into view, in its own table", () => {
    const other = mountFlash()
    const { container } = mountFlash()
    const scrolled: unknown[] = []
    const spy = vi
      .spyOn(Element.prototype, "scrollIntoView")
      .mockImplementation(function (this: Element, options) {
        scrolled.push([this, options])
      })
    api.flashRows(["gone", "p2"])
    api.scrollRowIntoView(1)
    api.flashRows(["p0"], { scrollIntoView: false })
    expect(scrolled).toEqual([
      [rowOf(container, "p2"), { block: "center" }],
      [rowOf(container, "p1"), { block: "nearest" }],
    ])
    expect(other.container).not.toBe(container)

    // A body that does not draw every row brings its own way.
    const scroller = vi.fn()
    api.register(scroller)
    api.scrollRowIntoView(999, { align: "end" })
    expect(scroller).toHaveBeenCalledWith(999, { align: "end" })
    api.register(null)
    api.scrollRowIntoView(0)
    expect(scrolled).toHaveLength(3)
    spy.mockRestore()
  })
})
