/** What people do with the root and its filters that is easy to break. */
import { nextTick, ref } from "vue"
import { expect, it } from "vitest"
import { screen } from "@testing-library/vue"
import userEvent from "@testing-library/user-event"
import DataTableFacetedFilter from "@/components/niko-table/components/DataTableFacetedFilter.vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import type { DataTableColumns } from "@/components/niko-table/types"
import {
  captured,
  columns,
  mountTemplate,
  people,
  type Person,
} from "./helpers"

const settle = async () => {
  await new Promise(done => setTimeout(done, 5))
  await nextTick()
}

for (const multiple of ["", "multiple"])
  it(`offers every option when the server filters ${multiple}`, async () => {
    mountTemplate(
      `<DataTableRoot :data="data" :columns="columns" :config="{ manualFiltering: true }">
         <DataTableFacetedFilter accessor-key="name" :options="options" ${multiple} />
       </DataTableRoot>`,
      () => ({
        data: people(1),
        columns,
        options: [
          { label: "Here", value: "Person 00", count: 10 },
          { label: "On another page", value: "Person 50", count: 5 },
        ],
      }),
      { DataTableFacetedFilter },
    )
    await userEvent.click(screen.getAllByRole("button", { name: /Name/ })[0]!)
    expect(
      (await screen.findAllByRole("option")).map(o => o.textContent!.trim()),
    ).toEqual(["Here10", "On another page5"])
  })

it("takes TanStack options that `config` also has; `config` wins", () => {
  const mount = (config: object) =>
    mountTemplate(
      `<DataTableRoot :data="data" :columns="columns" :options="options" :config="config">
         <Sortable /><Paginated /><Capture />
       </DataTableRoot>`,
      () => ({
        data: people(25),
        columns,
        config,
        options: {
          enableMultiSort: false,
          autoResetPageIndex: true,
          manualPagination: true,
          pageCount: 7,
        },
      }),
    )
  mount({})
  expect(captured.table.options).toMatchObject({
    enableMultiSort: false,
    autoResetPageIndex: true,
    manualPagination: true,
  })
  expect(captured.table.getPageCount()).toBe(7)
  mount({ enableMultiSort: true, pageCount: 9 })
  expect(captured.table.options.enableMultiSort).toBe(true)
  expect(captured.table.getPageCount()).toBe(9)
})

for (const inline of [
  `:config="{ manualPagination: true, pageCount: pages }"`,
  `:enable-row-selection="row => row.original.id !== locked"`,
  `:get-row-id="row => row.id + locked"`,
  `:options="{ meta: { locked } }"`,
])
  it(`selecting a row redraws no other with an inline ${inline.split("=")[0]}`, async () => {
    let draws = 0
    const counted: DataTableColumns<Person> = [
      { accessorKey: "name", cell: c => (draws++, c.getValue<string>()) },
    ]
    const rowSelection = ref({})
    mountTemplate(
      `<p>{{ Object.keys(rowSelection).length }} picked</p>
       <DataTableRoot v-model:row-selection="rowSelection" :data="data" :columns="counted" ${inline}>
         <DataTable><DataTableBody /></DataTable><Selectable /><Capture />
       </DataTableRoot>`,
      () => ({
        data: people(20),
        counted,
        rowSelection,
        pages: 3,
        locked: "p3",
      }),
    )
    draws = 0
    captured.table.getRowModel().rows[0]!.toggleSelected()
    await settle()
    expect(screen.getByText("1 picked")).toBeTruthy()
    expect(draws).toBeLessThanOrEqual(1)
  })

it("follows a row rule that changes", async () => {
  const locked = ref("p0")
  mountTemplate(
    `<DataTableRoot :data="data" :columns="columns" :enable-row-selection="row => row.original.id !== locked">
       <Selectable /><Capture />
     </DataTableRoot>`,
    () => ({ data: people(2), columns, locked }),
  )
  const can = () =>
    captured.table.getRowModel().rows.map(row => row.getCanSelect())
  expect(can()).toEqual([false, true])
  locked.value = "p1"
  await settle()
  expect(can()).toEqual([true, false])
})

it("the search box shows what its owner keeps", async () => {
  const text = ref("")
  mountTemplate(
    `<DataTableRoot :data="data" :columns="columns">
       <DataTableSearchFilter :model-value="text" @update:model-value="text = $event.slice(0, 3)" /><Capture />
     </DataTableRoot>`,
    () => ({ data: people(3), columns, text }),
    { DataTableSearchFilter },
  )
  const box = screen.getByLabelText<HTMLInputElement>("Search table")
  await userEvent.type(box, "Perso", { delay: 5 })
  await settle()
  expect([
    text.value,
    box.value,
    captured.table.atoms.globalFilter.get(),
  ]).toEqual(["Per", "Per", "Per"])
})

it("a bound value set to undefined clears the search", async () => {
  const search = ref<string | undefined>("Person 01")
  const text = ref<string | undefined>("Person 02")
  mountTemplate(
    `<DataTableRoot v-model:global-filter="search" :data="data" :columns="columns">
       <Filterable /><Capture />
     </DataTableRoot>`,
    () => ({ data: people(3), columns, search }),
  )
  const first = captured.table
  mountTemplate(
    `<DataTableRoot :data="data" :columns="columns">
       <DataTableSearchFilter v-model="text" /><Capture />
     </DataTableRoot>`,
    () => ({ data: people(3), columns, text }),
    { DataTableSearchFilter },
  )
  const tables = [first, captured.table]
  const counts = () => tables.map(t => t.getRowModel().rows.length)
  await settle()
  expect(counts()).toEqual([1, 1])
  search.value = undefined
  text.value = undefined
  await settle()
  expect(counts()).toEqual([3, 3])
})

it("leaves a column's width to its content, unless it sets a size", () => {
  mountTemplate(
    `<DataTableRoot :data="data" :columns="columns">
       <DataTable><DataTableHeader /><DataTableBody /></DataTable>
     </DataTableRoot>`,
    () => ({
      data: people(1),
      columns: [columns[0], { ...columns[1], size: 40 }],
    }),
  )
  expect(screen.getAllByRole("columnheader").map(th => th.style.width)).toEqual(
    ["", "40px"],
  )
})
