import { defineComponent, h, nextTick, ref, shallowRef } from "vue"
import { describe, expect, it, vi } from "vitest"
import { fireEvent, render } from "@testing-library/vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableErrorBoundary from "@/components/niko-table/core/DataTableErrorBoundary.vue"
import DataTableLoading from "@/components/niko-table/core/DataTableLoading.vue"
import DataTableLoadingMore from "@/components/niko-table/core/DataTableLoadingMore.vue"
import DataTableSkeleton from "@/components/niko-table/core/DataTableSkeleton.vue"
import DataTableEmptyFilteredMessage from "@/components/niko-table/components/DataTableEmptyFilteredMessage.vue"
import DataTableEmptyMessage from "@/components/niko-table/components/DataTableEmptyMessage.vue"
import DataTableToolbarSection from "@/components/niko-table/components/DataTableToolbarSection.vue"
import type { DataTableColumns } from "@/components/niko-table/types"
import {
  captured,
  columns,
  mountTemplate,
  people,
  type Person,
} from "./helpers"

const base = { data: people(3), columns }
const extra = {
  DataTableEmptyBody,
  DataTableErrorBoundary,
  DataTableLoading,
  DataTableLoadingMore,
  DataTableSkeleton,
  DataTableEmptyFilteredMessage,
  DataTableEmptyMessage,
  DataTableToolbarSection,
}

it("gives a row and a cell a class of your own", () => {
  const { container } = mountTemplate(
    `<DataTableRoot :data="data" :columns="columns">
       <DataTable>
         <DataTableBody
           :row-class="row => row.name"
           :cell-class="(row, columnId) => columnId"
         />
       </DataTable>
     </DataTableRoot>`,
    () => base,
  )
  const row = container.querySelector("tbody tr")!
  expect(row.className).toContain(base.data[0]!.name.split(" ")[0])
  expect(row.querySelector("td")!.className).toContain("name")
})

describe("DataTable", () => {
  it("is one scroll box the keyboard can reach", () => {
    const { container } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns">
         <DataTable class="max-h-[300px] shadow"><DataTableBody /></DataTable>
       </DataTableRoot>`,
      () => base,
    )
    const boxes = container.querySelectorAll('[data-slot="table-container"]')
    expect(boxes).toHaveLength(1)
    const box = boxes[0] as HTMLElement
    expect(box.tabIndex).toBe(0)
    expect(box.style.maxHeight).toBe("300px")
    expect(box.className).toContain("shadow")
    expect(box.className).not.toContain("max-h-[300px]")
  })

  it("takes a number of pixels as its height", () => {
    const { container } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns">
         <DataTable :height="200"><DataTableBody /></DataTable>
       </DataTableRoot>`,
      () => base,
    )
    const box = container.querySelector<HTMLElement>(
      '[data-slot="table-container"]',
    )!
    expect(box.style.height).toBe("200px")
    expect(box.style.maxHeight).toBe("200px")
  })
})

describe("DataTableHeader", () => {
  it("spans column groups", () => {
    const grouped: DataTableColumns<Person> = [
      { id: "who", header: "Who", columns },
    ]
    const { getByText, container } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns">
         <DataTable><DataTableHeader /><DataTableBody /></DataTable>
       </DataTableRoot>`,
      () => ({ ...base, columns: grouped }),
    )
    expect(getByText("Who").closest("th")!.getAttribute("colspan")).toBe("2")
    expect(container.querySelectorAll("col")).toHaveLength(2)
  })
})

describe("DataTableBody", () => {
  it("reports a row click, but not one on a button", async () => {
    const onRow = vi.fn()
    const withButton: DataTableColumns<Person> = [
      ...columns,
      { id: "go", header: "Go", cell: () => h("button", "Open") },
    ]
    const { getByText, getAllByText, container } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns">
         <DataTable><DataTableBody @row-click="onRow" /></DataTable>
       </DataTableRoot>`,
      () => ({ ...base, columns: withButton, onRow }),
    )
    await fireEvent.click(getAllByText("Open")[1]!)
    expect(onRow).not.toHaveBeenCalled()
    await fireEvent.click(getByText("Person 01"))
    expect(onRow).toHaveBeenCalledTimes(1)
    expect(onRow.mock.calls[0]![0]).toMatchObject({ id: "p1" })
    expect(container.querySelector("tbody tr")!.className).toContain(
      "cursor-pointer",
    )
  })

  it("does not take a click on a row of a table inside it", async () => {
    const onRow = vi.fn()
    const inner = [{ id: "p0", name: "Inside", age: 1 }]
    const { getByText } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns">
         <template #age-cell>
           <DataTableRoot :data="inner" :columns="columns">
             <DataTable><DataTableBody /></DataTable>
           </DataTableRoot>
         </template>
         <DataTable><DataTableBody @row-click="onRow" /></DataTable>
       </DataTableRoot>`,
      () => ({ ...base, data: people(1), inner, onRow }),
    )
    await fireEvent.click(getByText("Inside"))
    expect(onRow).not.toHaveBeenCalled()
    await fireEvent.click(getByText("Person 00"))
    expect(onRow).toHaveBeenCalledTimes(1)
  })

  it("reports scrolling and reaching the bottom", async () => {
    const onScroll = vi.fn()
    const onBottom = vi.fn()
    const { container } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns">
         <DataTable :height="100"><DataTableBody @scroll="onScroll" @scrolled-bottom="onBottom" /></DataTable>
       </DataTableRoot>`,
      () => ({ ...base, onScroll, onBottom }),
    )
    const box = container.querySelector('[data-slot="table-container"]')!
    await nextTick()
    Object.defineProperty(box, "scrollHeight", { value: 2000 })
    box.scrollTop = 100
    await fireEvent.scroll(box)
    expect(onScroll).toHaveBeenCalledTimes(1)
    expect(onBottom).not.toHaveBeenCalled()
    box.scrollTop = 1400
    await fireEvent.scroll(box)
    expect(onBottom).toHaveBeenCalledTimes(1)
  })

  it("redraws only the cells that read what changed", async () => {
    const drawn: string[] = []
    const counted: DataTableColumns<Person> = [
      {
        id: "select",
        header: "",
        cell: ({ row }) => (row.getIsSelected() ? "on" : "off"),
      },
      {
        accessorKey: "name",
        header: "Name",
        cell: ({ row }) => {
          drawn.push(row.id)
          return row.original.name
        },
      },
    ]
    const { getAllByText } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns"><Capture />
         <DataTable><DataTableBody /></DataTable></DataTableRoot>`,
      () => ({ ...base, columns: counted }),
    )
    drawn.length = 0
    captured.table.getRow("p1").toggleSelected()
    await nextTick()
    expect(getAllByText("on")).toHaveLength(1)
    expect(drawn).toEqual([])
  })
})

describe("the other body rows", () => {
  const TABLE = `
    <DataTableRoot :data="data" :columns="columns" :is-loading="loading" v-model:global-filter="search" :config="{ enableFilters: true }">
      <DataTable><DataTableBody>
        <DataTableSkeleton :rows="2" />
        <DataTableEmptyBody>
          <DataTableEmptyMessage>Nothing yet</DataTableEmptyMessage>
          <DataTableEmptyFilteredMessage>No matches</DataTableEmptyFilteredMessage>
        </DataTableEmptyBody>
        <DataTableLoadingMore :is-fetching="more" />
      </DataTableBody></DataTable>
    </DataTableRoot>`

  it("show a skeleton while loading, then rows or the right message", async () => {
    const loading = ref(true)
    const search = ref("")
    const data = ref<Person[]>([])
    const more = ref(false)
    const { container, queryByText } = mountTemplate(
      TABLE,
      () => ({ columns, loading, search, data, more }),
      extra,
    )
    expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(4)
    expect(queryByText("Nothing yet")).toBeNull()

    loading.value = false
    await nextTick()
    expect(container.querySelector('[data-slot="skeleton"]')).toBeNull()
    expect(
      queryByText("Nothing yet")!.closest("td")!.getAttribute("colspan"),
    ).toBe("2")

    data.value = people(2)
    await nextTick()
    expect(queryByText("Nothing yet")).toBeNull()

    search.value = "zzz"
    await nextTick()
    expect(queryByText("No matches")).toBeTruthy()
    expect(queryByText("Nothing yet")).toBeNull()

    more.value = true
    await nextTick()
    expect(queryByText("Loading more…")).toBeTruthy()
  })

  it("DataTableLoading shows its text, or yours", () => {
    const { queryByText } = mountTemplate(
      `<DataTableRoot :data="[]" :columns="columns" is-loading>
         <DataTable><DataTableBody><DataTableLoading /><DataTableLoading>Hold on</DataTableLoading></DataTableBody></DataTable>
       </DataTableRoot>`,
      () => base,
      extra,
    )
    expect(queryByText("Loading...")).toBeTruthy()
    expect(queryByText("Hold on")).toBeTruthy()
  })
})

describe("DataTableErrorBoundary", () => {
  it("shows the error and recovers", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    vi.spyOn(console, "warn").mockImplementation(() => {})
    const broken = ref(true)
    const onError = vi.fn()
    const Bomb = defineComponent(() => () => {
      if (broken.value) throw new Error("Boom")
      return h("p", "Fine")
    })
    const { getByText, queryByText } = mountTemplate(
      `<DataTableErrorBoundary @error="onError"><Bomb /></DataTableErrorBoundary>`,
      () => ({ onError }),
      { ...extra, Bomb },
    )
    await nextTick()
    expect(getByText("Table Error")).toBeTruthy()
    expect(getByText("Boom")).toBeTruthy()
    expect(onError).toHaveBeenCalledTimes(1)
    broken.value = false
    await fireEvent.click(getByText("Try Again"))
    expect(getByText("Fine")).toBeTruthy()
    expect(queryByText("Table Error")).toBeNull()
    vi.restoreAllMocks()
  })
})

it("DataTableErrorBoundary leaves a failed click to the app", async () => {
  const onError = vi.fn()
  const errorHandler = vi.fn()
  const SaveButton = {
    setup: () => ({ save: () => Promise.reject(new Error("500")) }),
    template: `<button @click="save">Save</button>`,
  }
  const { getByText, queryByText } = render(
    {
      components: { ...extra, SaveButton },
      setup: () => ({ onError }),
      template: `<DataTableErrorBoundary @error="onError"><SaveButton /></DataTableErrorBoundary>`,
    },
    { global: { config: { errorHandler } } },
  )
  await fireEvent.click(getByText("Save"))
  await vi.waitFor(() => expect(errorHandler).toHaveBeenCalledTimes(1))
  expect(queryByText("Table Error")).toBeNull()
  expect(getByText("Save")).toBeTruthy()
  expect(onError).not.toHaveBeenCalled()
})

describe("DataTableToolbarSection", () => {
  it("is a toolbar that takes classes and attributes", () => {
    const { getByRole } = mountTemplate(
      `<DataTableToolbarSection class="justify-between" aria-label="Tools">Hi</DataTableToolbarSection>`,
      () => ({}),
      extra,
    )
    const bar = getByRole("toolbar", { name: "Tools" })
    expect(bar.className).toContain("justify-between")
    expect(bar.getAttribute("aria-orientation")).toBe("horizontal")
  })
})

it("reports scrolling from a body that came after its table", async () => {
  const isReady = ref(false)
  const onScroll = vi.fn()
  const { container } = mountTemplate(
    `<DataTableRoot :data="data" :columns="columns">
       <DataTable><DataTableBody v-if="isReady" @scroll="onScroll" /></DataTable>
     </DataTableRoot>`,
    () => ({ ...base, isReady, onScroll }),
  )
  isReady.value = true
  await nextTick()
  await fireEvent.scroll(
    container.querySelector('[data-slot="table-container"]')!,
  )
  expect(onScroll).toHaveBeenCalledOnce()
})

it("says that another table needs a key", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
  const table = shallowRef()
  mountTemplate(
    `<DataTableRoot :data="data" :columns="columns"><Capture /></DataTableRoot>
     <DataTableRoot v-if="table" :table="table"><DataTable /></DataTableRoot>`,
    () => ({ ...base, table }),
  )
  table.value = captured.table
  await nextTick()
  expect(warn).not.toHaveBeenCalled()
  table.value = { ...captured.table }
  await nextTick()
  expect(warn).toHaveBeenCalledWith(expect.stringContaining(":key"))
  warn.mockRestore()
})
