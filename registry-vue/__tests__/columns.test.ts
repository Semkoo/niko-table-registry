import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, waitFor } from "@testing-library/vue"
import { h, nextTick, ref } from "vue"
import type {
  ColumnPinningState,
  ColumnSizingState,
  GroupingState,
} from "@tanstack/vue-table"
import DataTableColumnActions from "@/components/niko-table/components/DataTableColumnActions.vue"
import DataTableColumnAutoFit from "@/components/niko-table/components/DataTableColumnAutoFit.vue"
import DataTableColumnGroupMenu from "@/components/niko-table/components/DataTableColumnGroupMenu.vue"
import DataTableColumnGroupOptions from "@/components/niko-table/components/DataTableColumnGroupOptions.vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnPinMenu from "@/components/niko-table/components/DataTableColumnPinMenu.vue"
import DataTableColumnPinOptions from "@/components/niko-table/components/DataTableColumnPinOptions.vue"
import DataTableColumnResize from "@/components/niko-table/components/DataTableColumnResize.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import { useColumnSizingPersistence } from "@/components/niko-table/lib/use-column-sizing-persistence"
import type { DataTableColumns } from "@/components/niko-table/types"
import {
  captured,
  columns,
  mountTemplate,
  people,
  type Person,
} from "./helpers"

const components = { DataTableColumnAutoFit, DataTableColumnResize }
const headerOf = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`thead [data-col-id="${id}"]`)!
const cellOf = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`tbody [data-col-id="${id}"]`)!
const idsOf = (container: Element) =>
  [...container.querySelectorAll("tbody tr:first-child td")].map(cell =>
    cell.getAttribute("data-col-id"),
  )
const items = () =>
  [...document.querySelectorAll("[role=menuitem]")].map(item =>
    item.textContent!.trim(),
  )

describe("pinning", () => {
  const sized: DataTableColumns<Person> = [
    { id: "select", size: 40, cell: () => "" },
    { accessorKey: "name", header: "Name", size: 100 },
    { accessorKey: "age", header: "Age", size: 80 },
    { id: "actions", size: 60, cell: () => "" },
  ]
  const mountPinned = (columnPinning: ColumnPinningState) => {
    const pinning = ref(columnPinning)
    const view = mountTemplate(
      `<DataTableRoot v-model:column-pinning="pinning" :data="data" :columns="columns">
        <Capture /><DataTable><DataTableHeader /><DataTableBody /></DataTable>
      </DataTableRoot>`,
      () => ({ data: people(2), columns: sized, pinning }),
    )
    return { ...view, pinning }
  }

  it("moves a pinned column to its side and keeps it there", async () => {
    const { container, pinning } = mountPinned({ start: ["age"], end: [] })
    expect(idsOf(container)).toEqual(["age", "select", "name", "actions"])
    const age = cellOf(container, "age")
    expect(age.style.position).toBe("sticky")
    expect(age.style.left).toBe("0px")
    expect(age.style.width).toBe("80px")
    expect(headerOf(container, "age").style.zIndex).toBe("20")
    expect(cellOf(container, "actions").style.position).toBe("")

    captured.table.getColumn("actions")!.pin("end")
    captured.table.getColumn("age")!.pin(false)
    await nextTick()
    expect(pinning.value).toEqual({ start: [], end: ["actions"] })
    expect(cellOf(container, "age").style.position).toBe("")
    expect(cellOf(container, "actions").style.right).toBe("0px")
  })

  it("takes the checkbox column along with the first column", async () => {
    const { container, pinning } = mountPinned({ start: ["name"], end: [] })
    expect(idsOf(container)).toEqual(["select", "name", "age", "actions"])
    expect(cellOf(container, "name").style.left).toBe("40px")
    expect(pinning.value.start).toEqual(["name"])
    pinning.value = { start: [], end: ["name"] }
    await nextTick()
    expect(idsOf(container)).toEqual(["age", "actions", "select", "name"])
  })

  it("does not stick a header over several columns", () => {
    const { container } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns" :initial-state="{ columnPinning: { start: ['name'], end: [] } }">
        <DataTable><DataTableHeader /><DataTableBody /></DataTable>
      </DataTableRoot>`,
      () => ({
        data: people(1),
        columns: [{ id: "who", header: "Who", columns }],
      }),
    )
    expect(headerOf(container, "who").style.position).toBe("")
    expect(headerOf(container, "name").style.position).toBe("sticky")
  })

  it("is chosen in the header", async () => {
    const pinning = ref<ColumnPinningState>({ start: [], end: [] })
    const { container, getByRole } = mountTemplate(
      `<DataTableRoot v-model:column-pinning="pinning" :data="data" :columns="columns">
        <DataTable><DataTableHeader /><DataTableBody /></DataTable>
      </DataTableRoot>`,
      () => ({
        data: people(1),
        pinning,
        columns: [
          {
            accessorKey: "name",
            header: () =>
              h(DataTableColumnHeader, () => [
                h(DataTableColumnTitle),
                h(DataTableColumnPinMenu),
              ]),
          },
          {
            accessorKey: "age",
            enablePinning: false,
            header: () =>
              h(DataTableColumnHeader, () => h(DataTableColumnPinMenu)),
          },
        ] satisfies DataTableColumns<Person>,
      }),
    )
    expect(headerOf(container, "age").querySelector("button")).toBeNull()
    const trigger = getByRole("button", { name: "Pin column" })
    await fireEvent.keyDown(trigger, { key: "Enter" })
    await waitFor(() =>
      expect(items()).toEqual(["Pin to Left", "Pin to Right"]),
    )
    await fireEvent.click(document.querySelectorAll("[role=menuitem]")[1]!)
    expect(pinning.value).toEqual({ start: [], end: ["name"] })
    await fireEvent.keyDown(
      getByRole("button", { name: "Pin column", hidden: true }),
      { key: "Enter" },
    )
    await waitFor(() =>
      expect(items()).toEqual(["Pin to Left", "Pin to Right", "Unpin"]),
    )
    await fireEvent.click(document.querySelectorAll("[role=menuitem]")[2]!)
    expect(pinning.value.end).toEqual([])
  })
})

it("groups by a column from its header, and turns grouping on", async () => {
  const grouping = ref<GroupingState>([])
  const { container, getByRole } = mountTemplate(
    `<DataTableRoot v-model:grouping="grouping" :data="data" :columns="columns">
      <DataTable><DataTableHeader /><DataTableBody /></DataTable>
    </DataTableRoot>`,
    () => ({
      data: people(4).map((person, i) => ({ ...person, name: `N${i % 2}` })),
      grouping,
      columns: [
        {
          accessorKey: "name",
          header: () =>
            h(DataTableColumnHeader, () => [
              h(DataTableColumnGroupMenu),
              h(DataTableColumnActions, () => [
                h(DataTableColumnPinOptions),
                h(DataTableColumnGroupOptions),
              ]),
            ]),
        },
        { accessorKey: "age", enableGrouping: false },
      ] satisfies DataTableColumns<Person>,
    }),
  )
  const trigger = () =>
    getByRole("button", { name: "Group column", hidden: true })
  await fireEvent.keyDown(trigger(), { key: "Enter" })
  await waitFor(() => expect(items()).toEqual(["Group by"]))
  await fireEvent.click(document.querySelector("[role=menuitem]")!)
  expect(grouping.value).toEqual(["name"])
  expect(container.querySelectorAll("tbody tr")).toHaveLength(2)
  await fireEvent.keyDown(trigger(), { key: "Enter" })
  await waitFor(() => expect(items()).toEqual(["Stop grouping by"]))
})

describe("resizing", () => {
  const sized: DataTableColumns<Person> = [
    { accessorKey: "name", header: "Name", size: 100 },
    { accessorKey: "age", header: "Age", size: 80, maxSize: 200 },
    { id: "actions", size: 60, enableResizing: false, cell: () => "…" },
  ]
  const mountSized = (setup: Record<string, unknown> = {}, extra = "") => {
    const sizing = ref<ColumnSizingState>({})
    const view = mountTemplate(
      `<DataTableRoot v-model:column-sizing="sizing" :data="data" :columns="columns">
        <DataTableColumnResize />${extra}
        <Capture /><DataTable><DataTableHeader /><DataTableBody /></DataTable>
      </DataTableRoot>`,
      () => ({ data: people(3), columns: sized, sizing, ...setup }),
      components,
    )
    return { ...view, sizing }
  }
  const handleOf = (container: Element, id: string) =>
    headerOf(container, id).querySelector<HTMLElement>("[role=separator]")!
  const tableStyle = (container: Element) =>
    container.querySelector("table")!.style

  it("lets the first column fill the table, and the next once it is sized", async () => {
    const { container, sizing } = mountSized()
    expect(tableStyle(container).tableLayout).toBe("fixed")
    expect(tableStyle(container).width).toBe("100%")
    expect(tableStyle(container).minWidth).toBe("240px")
    expect(headerOf(container, "name").style.width).toBe("")
    expect(cellOf(container, "age").style.width).toBe("80px")
    expect(handleOf(container, "actions")).toBeNull()

    sizing.value = { name: 150 }
    await nextTick()
    expect(cellOf(container, "name").style.width).toBe("150px")
    expect(cellOf(container, "age").style.width).toBe("")
    sizing.value = { name: 150, age: 90 }
    await nextTick()
    expect(tableStyle(container).width).toBe("300px")
  })

  it("changes nothing on a table that cannot be resized", () => {
    const { container } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns">
        <DataTable><DataTableHeader /><DataTableBody /></DataTable>
      </DataTableRoot>`,
      () => ({ data: people(1), columns: sized }),
    )
    expect(tableStyle(container).tableLayout).toBe("")
    expect(container.querySelector("[role=separator]")).toBeNull()
    expect(cellOf(container, "name").style.width).toBe("100px")
  })

  it("works with the keyboard, within the column's limits", async () => {
    const { container, sizing } = mountSized()
    const age = handleOf(container, "age")
    expect(age.getAttribute("aria-label")).toContain("Resize column")
    expect(age.getAttribute("aria-valuemin")).toBe("40")
    expect(age.getAttribute("aria-valuemax")).toBe("200")
    await fireEvent.keyDown(age, { key: "ArrowRight" })
    expect(sizing.value).toEqual({ age: 88 })
    expect(age.getAttribute("aria-valuenow")).toBe("88")
    await fireEvent.keyDown(age, { key: "ArrowLeft", shiftKey: true })
    expect(sizing.value).toEqual({ age: 48 })
    await fireEvent.keyDown(age, { key: "ArrowLeft", shiftKey: true })
    expect(sizing.value).toEqual({ age: 40 })

    // The column that fills starts from the width it has on screen.
    const name = headerOf(container, "name")
    vi.spyOn(name, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 500, 40),
    )
    const handle = handleOf(container, "name")
    await fireEvent.focus(handle)
    expect(handle.getAttribute("aria-valuenow")).toBe("500")
    await fireEvent.keyDown(handle, { key: "ArrowRight" })
    expect(sizing.value.name).toBe(508)
  })

  it("fits a column to its text", async () => {
    const width = vi.fn(() => new DOMRect(0, 0, 70, 20))
    Object.assign(Range.prototype, { getBoundingClientRect: width })
    const { container, sizing } = mountSized()
    await fireEvent.dblClick(handleOf(container, "age"))
    expect(sizing.value).toEqual({ age: 122 })
    width.mockReturnValue(new DOMRect(0, 0, 900, 20))
    await fireEvent.keyDown(handleOf(container, "name"), { key: "Enter" })
    expect(sizing.value.name).toBe(952)
    await fireEvent.keyDown(handleOf(container, "age"), { key: "Enter" })
    expect(sizing.value.age).toBe(200)
  })

  it("draws a line while dragging, and no cell until the drag ends", async () => {
    vi.stubGlobal("requestAnimationFrame", undefined)
    const drawn: string[] = []
    const { container, sizing } = mountSized({
      columns: [
        ...sized,
        {
          id: "plain",
          enableResizing: false,
          header: () => {
            drawn.push("header")
            return "Plain"
          },
          cell: ({ row }) => {
            drawn.push(row.id)
            return row.id
          },
        },
      ] satisfies DataTableColumns<Person>,
    })
    const observer = new MutationObserver(() => {})
    observer.observe(container.querySelector("tbody")!, {
      subtree: true,
      attributes: true,
      childList: true,
    })
    const line = () =>
      container.querySelector<HTMLElement>("[data-slot=column-resize-preview]")
    drawn.length = 0

    await fireEvent.mouseDown(handleOf(container, "age"), { clientX: 100 })
    for (const clientX of [105, 110, 130]) {
      await fireEvent.mouseMove(document, { clientX })
      await nextTick()
      // Before any callback could take them.
      expect(observer.takeRecords()).toEqual([])
    }
    expect(line()?.style.left).toBe("30px")
    expect(sizing.value).toEqual({})

    await fireEvent.mouseUp(document, { clientX: 130 })
    expect(line()).toBeNull()
    expect(sizing.value).toEqual({ age: 110 })
    expect(cellOf(container, "age").style.width).toBe("110px")
    // Even then the content of the cells stays: only their widths change.
    expect(drawn).toEqual([])
    vi.unstubAllGlobals()
  })

  it("drags the column that fills, and forgets a drag that is taken away", async () => {
    const { container, sizing, unmount } = mountSized()
    vi.spyOn(
      headerOf(container, "name"),
      "getBoundingClientRect",
    ).mockReturnValue(new DOMRect(0, 0, 500, 40))
    const line = () =>
      container.querySelector<HTMLElement>("[data-slot=column-resize-preview]")
    const pointer = async (target: EventTarget, type: string, clientX = 0) => {
      target.dispatchEvent(new MouseEvent(type, { clientX, bubbles: true }))
      await nextTick()
    }
    await pointer(handleOf(container, "name"), "pointerdown", 500)
    await pointer(window, "pointermove", 480)
    expect(line()?.style.left).toBe("480px")
    await pointer(window, "pointercancel")
    expect(line()).toBeNull()
    await pointer(window, "pointerup", 300)
    expect(sizing.value).toEqual({})

    await pointer(handleOf(container, "name"), "pointerdown", 500)
    await pointer(window, "pointerup", 450)
    expect(sizing.value).toEqual({ name: 450 })

    // `age` fills now.
    await pointer(handleOf(container, "age"), "pointerdown", 100)
    unmount()
    await pointer(window, "pointerup", 150)
    expect(sizing.value).toEqual({ name: 450 })
  })

  it("sizes columns under a group from the columns, not the group", () => {
    const { container } = mountSized({
      columns: [
        { id: "who", header: "Who", columns: sized.slice(0, 2) },
        sized[2],
      ],
      sizing: ref({ name: 300 }),
    })
    const cols = [...container.querySelectorAll<HTMLElement>("colgroup > col")]
    expect(cols.map(col => col.style.width)).toEqual(["300px", "", "60px"])
    expect(headerOf(container, "who").style.width).toBe("")
    // The group has a handle for both; the place above `actions` has none.
    expect(
      container.querySelectorAll("thead tr:first-child [role=separator]"),
    ).toHaveLength(1)
  })

  it("starts no column narrower than its title", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      measureText: (text: string) => ({ width: text.length * 20 }),
    } as never)
    const { container, sizing } = mountSized()
    await nextTick()
    // 3 letters of 20px, and 28px around them.
    expect(cellOf(container, "age").style.width).toBe("88px")
    sizing.value = { age: 50 }
    await nextTick()
    expect(cellOf(container, "age").style.width).toBe("50px")
    vi.restoreAllMocks()
  })

  it("fits a title from a #header slot too, and cuts it off when narrower", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      measureText: (text: string) => ({ width: text.length * 20 }),
    } as never)
    const { container } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns">
        <template #header>
          <DataTableColumnHeader><DataTableColumnTitle /></DataTableColumnHeader>
        </template>
        <DataTableColumnResize />
        <DataTable><DataTableHeader /><DataTableBody /></DataTable>
      </DataTableRoot>`,
      () => ({
        data: people(1),
        columns: [
          { accessorKey: "name" },
          { accessorKey: "age", size: 50, meta: { label: "Years" } },
        ] satisfies DataTableColumns<Person>,
      }),
      { ...components, DataTableColumnHeader, DataTableColumnTitle },
    )
    await nextTick()
    // 5 letters of 20px, 28px around them and 24px for the sort button.
    expect(headerOf(container, "age").style.width).toBe("152px")
    expect(headerOf(container, "age").className).toContain("truncate")
    vi.restoreAllMocks()
  })

  describe("auto-fit", () => {
    let resize: () => void
    beforeEach(() => {
      const callbacks: (() => void)[] = []
      resize = () => callbacks.forEach(callback => callback())
      vi.stubGlobal(
        "ResizeObserver",
        class {
          constructor(callback: () => void) {
            callbacks.push(callback)
          }
          observe() {}
          unobserve() {}
          disconnect() {}
        },
      )
    })
    afterEach(() => void vi.unstubAllGlobals())
    const measured = async () => {
      await nextTick()
      resize()
      await nextTick()
      await nextTick()
    }

    it("shares the width that is left, until someone resizes", async () => {
      const { container, sizing } = mountSized({}, "<DataTableColumnAutoFit />")
      // The box is 800px wide in jsdom. `age` stops at its most, so `name`
      // gets the rest.
      await measured()
      expect(sizing.value).toEqual({ name: 539, age: 200 })
      await fireEvent.keyDown(handleOf(container, "name"), {
        key: "ArrowLeft",
        shiftKey: true,
      })
      await measured()
      expect(sizing.value).toEqual({ name: 499, age: 200 })
    })

    it("leaves widths that are already there", async () => {
      mountSized({ sizing: ref({ name: 120 }) }, "<DataTableColumnAutoFit />")
      await measured()
      expect(captured.table.atoms.columnSizing.get()).toEqual({ name: 120 })
    })
  })

  describe("saved widths", () => {
    const KEY = "test-widths"
    afterEach(() => localStorage.clear())
    const mountSaved = () => {
      let reset = () => {}
      const view = mountTemplate(
        `<DataTableRoot v-model:column-sizing="columnSizing" :data="data" :columns="columns">
          <DataTableColumnResize />
          <DataTable><DataTableHeader /><DataTableBody /></DataTable>
        </DataTableRoot>`,
        () => {
          const { columnSizing, resetColumnSizing } =
            useColumnSizingPersistence(KEY)
          reset = resetColumnSizing
          return { data: people(1), columns: sized, columnSizing }
        },
        components,
      )
      return { ...view, reset: () => reset() }
    }
    const stored = () => JSON.parse(localStorage.getItem(KEY) ?? "null")

    it("come back, are saved at once, and can be reset", async () => {
      localStorage.setItem(KEY, JSON.stringify({ age: 150 }))
      const { container, reset } = mountSaved()
      await nextTick()
      expect(cellOf(container, "age").style.width).toBe("150px")
      void fireEvent.keyDown(handleOf(container, "age"), { key: "ArrowRight" })
      expect(stored()).toEqual({ age: 158 })
      await nextTick()
      reset()
      await nextTick()
      expect(stored()).toEqual({})
      expect(cellOf(container, "age").style.width).toBe("80px")
    })

    it("follow another tab, and ignore what is not a width", async () => {
      localStorage.setItem(KEY, "{not json")
      const { container } = mountSaved()
      await nextTick()
      expect(cellOf(container, "age").style.width).toBe("80px")
      const newValue = JSON.stringify({ age: 130, name: "wide", actions: -4 })
      localStorage.setItem(KEY, newValue)
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: KEY,
          newValue,
          storageArea: localStorage,
        }),
      )
      await nextTick()
      expect(cellOf(container, "age").style.width).toBe("130px")
      expect(cellOf(container, "actions").style.width).toBe("60px")
      expect(cellOf(container, "name").style.width).toBe("")
    })
  })
})
