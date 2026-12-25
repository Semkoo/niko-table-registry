import { h, nextTick, ref, type VNode } from "vue"
import { describe, expect, it } from "vitest"
import { detectFeatures } from "@/components/niko-table/config/feature-detection"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import {
  captured,
  columns,
  firstCells,
  Filterable,
  mountTemplate,
  Paginated,
  people,
  Sortable,
} from "./helpers"

const base = { data: people(25), columns }

describe("detectFeatures", () => {
  const found = (nodes: VNode[]) => detectFeatures(nodes)

  it("finds pieces in elements, arrays and nested slots", () => {
    expect(
      found([
        h("div", [h("p", [h(Paginated)])]),
        h("section", {}, [[h(Sortable)]] as never),
        h(DataTableColumnHeader, null, { default: () => [h(Filterable)] }),
      ]),
    ).toMatchObject({
      enablePagination: true,
      enableSorting: true,
      enableFilters: true,
    })
  })

  it("skips a slot that needs real props", () => {
    const broken = h(DataTableColumnHeader, null, {
      default: ({ row }: { row: { id: string } }) => h("i", row.id),
    } as never)
    expect(found([broken, h(Paginated)])).toEqual({
      enableSorting: true,
      enablePagination: true,
    })
  })

  it("reads column headers, groups included", () => {
    expect(
      detectFeatures(
        [],
        [
          {
            header: "Group",
            columns: [{ header: () => h("b", [h(Sortable)]) }],
          },
        ],
      ),
    ).toEqual({ enableSorting: true })
    expect(detectFeatures([], [{ enableColumnFilter: true }])).toEqual({
      enableFilters: true,
    })
  })
})

describe("features on the root", () => {
  it("are on in the first render", () => {
    const { container } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns">
         <DataTable><DataTableBody /></DataTable><div><Paginated /></div>
       </DataTableRoot>`,
      () => base,
    )
    expect(firstCells(container)).toHaveLength(10)
  })

  it("stay off without a piece", () => {
    const { container } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns"><Capture />
         <DataTable><DataTableBody /></DataTable></DataTableRoot>`,
      () => base,
    )
    expect(firstCells(container)).toHaveLength(25)
    expect(captured.table.getColumn("name")!.getCanSort()).toBe(false)
  })

  it("turn on for a piece that shows up later", async () => {
    const show = ref(false)
    const { container } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns">
         <DataTable><DataTableBody /></DataTable><Paginated v-if="show" />
       </DataTableRoot>`,
      () => ({ ...base, show }),
    )
    expect(firstCells(container)).toHaveLength(25)
    show.value = true
    await nextTick()
    await nextTick()
    expect(firstCells(container)).toHaveLength(10)
  })

  it("turn on for a piece inside your own component", async () => {
    const { container } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns">
         <DataTable><DataTableBody /></DataTable><Mine />
       </DataTableRoot>`,
      () => base,
      { Mine: { components: { Paginated }, template: `<p><Paginated /></p>` } },
    )
    await nextTick()
    expect(firstCells(container)).toHaveLength(10)
  })

  it("follow config first", () => {
    const { container } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns" :config="{ enablePagination: false }">
         <DataTable><DataTableBody /></DataTable><Paginated />
       </DataTableRoot>`,
      () => base,
    )
    expect(firstCells(container)).toHaveLength(25)
  })
})
