import { existsSync, readdirSync, readFileSync } from "node:fs"
import { h, nextTick, ref, type VNode } from "vue"
import { describe, expect, it } from "vitest"
import { detectFeatures } from "@/components/niko-table/config/feature-detection"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import TableColumnGroupMenu from "@/components/niko-table/filters/TableColumnGroupMenu.vue"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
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

it("a Table* piece asks for the features its DataTable* twin does", () => {
  const root = "src/registry/vue/niko-table"
  const featuresOf = (file: string) =>
    /tableFeatures: (\{[^}]*\})/.exec(readFileSync(file, "utf8"))?.[1]
  const twins = readdirSync(`${root}/components`)
    .map(name => [
      `${root}/components/${name}`,
      `${root}/filters/${name.replace("DataTable", "Table")}`,
    ])
    .filter(([piece, twin]) => featuresOf(piece!) && existsSync(twin!))
  expect(twins.length).toBeGreaterThan(10)
  for (const [piece, twin] of twins)
    expect(featuresOf(twin!), twin).toBe(featuresOf(piece!))
})

it("TableColumnGroupMenu turns grouping on by itself", async () => {
  const { container } = mountTemplate(
    `<DataTableRoot :data="data" :columns="columns"><Capture />
       <GroupMenu /></DataTableRoot>`,
    () => base,
    {
      GroupMenu: {
        setup() {
          const { table } = useDataTable()
          return () =>
            h(TableColumnGroupMenu as never, {
              column: table.getColumn("name"),
            })
        },
      },
    },
  )
  await nextTick()
  expect(container.textContent).toContain("Group column")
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
