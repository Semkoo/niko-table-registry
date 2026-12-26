/**
 * Rows, columns and the view menu's columns in another order. dnd-kit's own
 * moves need a layout, which jsdom has not: `scripts/test-vue-previews.mjs`
 * drags with a mouse, a finger and the keyboard. Here its events are sent by
 * hand, to check what the table makes of them.
 */
import { afterEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/vue"
import { defineComponent, nextTick, ref, shallowRef, type Component } from "vue"
import { useDragDropManager } from "@dnd-kit/vue"
import type { ColumnOrderState } from "@tanstack/vue-table"
import DataTableColumnDndProvider from "@/components/niko-table/components/DataTableColumnDndProvider.vue"
import DataTableRowDndProvider from "@/components/niko-table/components/DataTableRowDndProvider.vue"
import DataTableRowDragHandle from "@/components/niko-table/components/DataTableRowDragHandle.vue"
import DataTableViewDndMenu from "@/components/niko-table/components/DataTableViewDndMenu.vue"
import DataTableColumnResize from "@/components/niko-table/components/DataTableColumnResize.vue"
import DataTableVirtualizedBody from "@/components/niko-table/core/DataTableVirtualizedBody.vue"
import type { DataTableColumns } from "@/components/niko-table/types"
import { captured, columns, mountTemplate, people } from "./helpers"

type Manager = NonNullable<ReturnType<typeof useDragDropManager>["value"]>
let manager: Manager
/** Hands dnd-kit's manager to the test. */
const Grab = defineComponent({
  setup() {
    const found = useDragDropManager()
    return () => {
      if (found.value) manager = found.value
      return null
    }
  },
})
const over = async (source: string, target: string) => {
  manager.monitor.dispatch("dragover", {
    operation: { source: { id: source }, target: { id: target } },
    preventDefault() {},
  } as never)
  await nextTick()
}
const end = async (canceled = false) => {
  manager.monitor.dispatch("dragend", {
    operation: { source: null, target: null },
    canceled,
  } as never)
  await nextTick()
}

const parts: Record<string, Component> = {
  DataTableColumnDndProvider,
  DataTableColumnResize,
  DataTableRowDndProvider,
  DataTableRowDragHandle,
  DataTableViewDndMenu,
  DataTableVirtualizedBody,
  Grab,
}
const rowIds = (container: Element) =>
  [...container.querySelectorAll<HTMLElement>("tbody tr[data-row-id]")].map(
    row => row.dataset.rowId,
  )
const headIds = (container: Element) =>
  [...container.querySelectorAll<HTMLElement>("thead th")].map(
    head => head.dataset.colId,
  )

afterEach(() => vi.restoreAllMocks())

describe("rows", () => {
  function mount(root = "", body = "<DataTableBody />") {
    const data = shallowRef(people(4))
    const onReorder = vi.fn()
    const view = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns" ${root}>
        <template #name-cell="{ row }">{{ row.original.name }}<DataTableRowDragHandle /></template>
        <Capture /><Sortable /><Filterable />
        <DataTableRowDndProvider v-model="data" @reorder="onReorder">
          <Grab />
          <DataTable><DataTableHeader />${body}</DataTable>
        </DataTableRowDndProvider>
      </DataTableRoot>`,
      () => ({ data, columns, onReorder }),
      parts,
    )
    const ids = () => data.value.map(person => person.id)
    return { ...view, data, ids, onReorder }
  }

  it("show the new order while dragging, and keep it on a drop", async () => {
    const { container, ids, onReorder } = mount()
    await over("p0", "p2")
    expect(rowIds(container)).toEqual(["p1", "p2", "p0", "p3"])
    expect(ids()).toEqual(["p0", "p1", "p2", "p3"])
    // Over the row that has made way: one place back.
    await over("p0", "p2")
    expect(rowIds(container)).toEqual(["p1", "p0", "p2", "p3"])
    await over("p0", "p2")
    await end()
    expect(ids()).toEqual(["p1", "p2", "p0", "p3"])
    expect(rowIds(container)).toEqual(["p1", "p2", "p0", "p3"])
    expect(onReorder).toHaveBeenCalledTimes(1)
    expect(onReorder.mock.calls[0]![1]).toEqual({
      activeId: "p0",
      overId: "p2",
    })
  })

  it("go back when the drag is cancelled, or ends where it began", async () => {
    const { container, ids, onReorder } = mount()
    await over("p3", "p0")
    expect(rowIds(container)).toEqual(["p3", "p0", "p1", "p2"])
    await end(true)
    expect(rowIds(container)).toEqual(["p0", "p1", "p2", "p3"])
    await over("p3", "p2")
    await over("p3", "p2")
    await end()
    expect(ids()).toEqual(["p0", "p1", "p2", "p3"])
    expect(onReorder).not.toHaveBeenCalled()
  })

  it("move in the data by the row they are over, not by the place on screen", async () => {
    // Ages 20, 27, 34, 41: the filter leaves p1 and p3.
    const { ids, container } = mount(
      `:column-filters="[{ id: 'age', value: { operator: 'in', value: ['27', '41'] } }]"`,
    )
    captured.table.setSorting([{ id: "name", desc: true }])
    await nextTick()
    const shown = rowIds(container)
    expect(shown[0]).toBe("p3")
    // The last on screen onto the first.
    await over(shown.at(-1)!, "p3")
    await end()
    const moved = shown.at(-1)!
    const rest = ["p0", "p1", "p2", "p3"].filter(id => id !== moved)
    expect(ids()).toEqual([...rest, moved])
  })

  it("keep their row in a long table while it is out of view", async () => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
      width: 800,
      height: 40,
    } as DOMRect)
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(400)
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(800)
    const { container, data } = mount(
      "",
      `<DataTableVirtualizedBody :estimate-size="40" fixed-row-height :overscan="2" />`,
    )
    data.value = people(300)
    await nextTick()
    const box = container.querySelector<HTMLElement>(
      "[data-slot=table-container]",
    )!
    const scroll = async (top: number) => {
      box.scrollTop = top
      await fireEvent.scroll(box)
      await nextTick()
    }
    await over("p0", "p1")
    expect(rowIds(container).slice(0, 2)).toEqual(["p1", "p0"])
    await scroll(200 * 40)
    await scroll(200 * 40)
    expect(rowIds(container)[0]).toBe("p0")
    expect(rowIds(container)).toContain("p200")
    expect(rowIds(container)).not.toContain("p100")
    const spacers = [
      ...container.querySelectorAll<HTMLElement>("tbody tr[aria-hidden] td"),
    ].map(cell => parseFloat(cell.style.height))
    expect(
      spacers.reduce((sum, height) => sum + height, 0) +
        rowIds(container).length * 40,
    ).toBe(300 * 40)
    await end(true)
    expect(rowIds(container)).not.toContain("p0")
  })

  it("have a handle with a name, that says when it is used wrongly", () => {
    const { getAllByRole } = mount()
    expect(getAllByRole("button", { name: "Drag to reorder" })).toHaveLength(4)
    vi.spyOn(console, "warn").mockImplementation(() => {})
    expect(() => render(DataTableRowDragHandle)).toThrow(
      "DataTableRowDragHandle must be used in a cell",
    )
  })
})

describe("columns", () => {
  type Row = { id: string } & Record<"a" | "b" | "c" | "d", string>
  const four: DataTableColumns<Row> = (["a", "b", "c", "d"] as const).map(
    id => ({ accessorKey: id, header: id }),
  )
  function mount({
    order = [] as string[],
    pinning = { start: [] as string[], end: [] as string[] },
    given = four,
    bound = true,
  } = {}) {
    const columnOrder = ref<ColumnOrderState>(order)
    const view = mountTemplate(
      `<DataTableRoot ${bound ? 'v-model:column-order="columnOrder"' : ""} :column-pinning="pinning" :data="data" :columns="given">
        <DataTableColumnResize />
        <DataTableColumnDndProvider>
          <Grab />
          <DataTable><DataTableHeader /><DataTableBody /></DataTable>
        </DataTableColumnDndProvider>
      </DataTableRoot>`,
      () => ({
        columnOrder,
        pinning,
        given,
        data: [{ id: "1", a: "a", b: "b", c: "c", d: "d" }],
      }),
      parts,
    )
    return { ...view, columnOrder }
  }

  it("move with their cells while dragging, and stay on a drop", async () => {
    const { container, columnOrder } = mount()
    await over("d", "a")
    expect(headIds(container)).toEqual(["d", "a", "b", "c"])
    expect(container.querySelector("tbody")!.textContent).toBe("dabc")
    expect(columnOrder.value).toEqual([])
    await end()
    expect(columnOrder.value).toEqual(["d", "a", "b", "c"])
    await over("d", "c")
    await end(true)
    expect(headIds(container)).toEqual(["d", "a", "b", "c"])
  })

  it("move without a v-model too", async () => {
    const { container } = mount({ bound: false })
    await over("b", "a")
    await end()
    expect(headIds(container)).toEqual(["b", "a", "c", "d"])
  })

  it("move when the order leaves them out", async () => {
    const { columnOrder } = mount({ order: ["c", "b"] })
    await over("d", "c")
    await end()
    expect(columnOrder.value).toEqual(["d", "c", "b", "a"])
  })

  it("move between the pinned ones, which stay put", async () => {
    const { container, columnOrder } = mount({
      pinning: { start: ["a"], end: ["d"] },
    })
    await over("b", "a")
    await end()
    expect(columnOrder.value).toEqual([])
    const pinned = container.querySelector("[data-col-id=a]")!
    expect(pinned.hasAttribute("tabindex")).toBe(false)
    expect(pinned.hasAttribute("aria-roledescription")).toBe(false)
    await over("c", "b")
    await end()
    expect(headIds(container)).toEqual(["a", "c", "b", "d"])
  })

  it("leave the headers of groups alone", async () => {
    const { container } = mount({
      given: [
        { id: "ab", header: "AB", columns: four.slice(0, 2) },
        ...four.slice(2),
      ],
    })
    const group = container.querySelector("[data-col-id=ab]")!
    expect(group.hasAttribute("tabindex")).toBe(false)
    expect(group.hasAttribute("aria-roledescription")).toBe(false)
    const head = container.querySelector("[data-col-id=a]")!
    expect(head.getAttribute("role")).toBe("columnheader")
    await waitFor(() => expect(head.getAttribute("tabindex")).toBe("0"))
  })
})

describe("DataTableViewDndMenu", () => {
  async function open(root = "") {
    const columnOrder = ref<ColumnOrderState>([])
    const onChange = vi.fn()
    const view = mountTemplate(
      `<DataTableRoot v-model:column-order="columnOrder" :data="data" :columns="columns" ${root}>
        <Capture />
        <DataTableViewDndMenu @column-visibility-change="onChange" @reset="columnOrder = []">
        </DataTableViewDndMenu>
      </DataTableRoot>`,
      () => ({
        columnOrder,
        onChange,
        data: people(1),
        columns: [{ id: "select" }, ...columns, { accessorKey: "id" }],
      }),
      parts,
    )
    await fireEvent.click(
      screen.getByRole("combobox", { name: "Toggle columns" }),
    )
    await screen.findByPlaceholderText("Search columns...")
    return { ...view, columnOrder, onChange }
  }

  it("has a named grip for each column", async () => {
    const { getAllByRole } = await open()
    expect(
      getAllByRole("button", { name: /^Reorder/ }).map(button =>
        button.getAttribute("aria-label"),
      ),
    ).toEqual(["Reorder Name", "Reorder Age", "Reorder Id"])
  })

  it("shows and hides a column, and resets", async () => {
    const { getByRole, onChange, columnOrder } = await open()
    await fireEvent.click(getByRole("option", { name: "Age" }))
    expect(captured.table.getColumn("age")!.getIsVisible()).toBe(false)
    expect(onChange).toHaveBeenCalledWith("age", false)
    columnOrder.value = ["age"]
    await fireEvent.click(getByRole("button", { name: "Reset to defaults" }))
    expect(columnOrder.value).toEqual([])
  })
})

describe("a control in a header to drag", () => {
  const press = async (selector: string, by: number) => {
    const { container } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns">
        <template #name-header><button type="button">Plain</button><input /></template>
        <DataTableColumnDndProvider>
          <Grab /><DataTable><DataTableHeader /><DataTableBody /></DataTable>
        </DataTableColumnDndProvider>
      </DataTableRoot>`,
      () => ({ data: people(2), columns }),
      parts,
    )
    await nextTick()
    // Stopped as it begins: the rest of a drag needs a layout.
    const onBegin = vi.fn((event: { preventDefault(): void }) =>
      event.preventDefault(),
    )
    manager.monitor.addEventListener("beforedragstart", onBegin)
    const at = {
      pointerId: 1,
      isPrimary: true,
      button: 0,
      pointerType: "mouse",
    }
    const target = container.querySelector(selector)!
    await fireEvent.pointerDown(target, { ...at, clientX: 10, clientY: 10 })
    await fireEvent.pointerMove(target, {
      ...at,
      clientX: 10 + by,
      clientY: 10,
    })
    await new Promise(resolve => setTimeout(resolve, 20))
    return onBegin.mock.calls.length
  }

  it("keeps its click: a drag begins once the mouse has moved", async () => {
    expect(await press("thead button", 2)).toBe(0)
    expect(await press("thead button", 30)).toBe(1)
  })

  it("lets the mouse select text in an input", async () => {
    expect(await press("thead input", 30)).toBe(0)
  })
})
