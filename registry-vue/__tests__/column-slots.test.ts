import { h, ref } from "vue"
import { createSSRApp } from "vue"
import { renderToString } from "vue/server-renderer"
import { fireEvent } from "@testing-library/vue"
import { describe, expect, it } from "vitest"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnSortMenu from "@/components/niko-table/components/DataTableColumnSortMenu.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import type { DataTableColumns } from "@/components/niko-table/types"
import {
  captured,
  columns,
  mountTemplate,
  people,
  pieces,
  type Person,
} from "./helpers"

const header = {
  DataTableColumnHeader,
  DataTableColumnSortMenu,
  DataTableColumnTitle,
}
const table = `<DataTable><DataTableHeader /><DataTableBody /></DataTable><Capture />`
const heads = (container: Element) =>
  [...container.querySelectorAll("th")].map(th => th.textContent?.trim())
const cells = (container: Element, id: string) =>
  [...container.querySelectorAll(`td[data-col-id="${id}"]`)].map(td =>
    td.textContent?.trim(),
  )

describe("column slots on the root", () => {
  it("draw a cell and a header by the column's id", () => {
    const { container } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns">
         <template #age-cell="{ row }"><b>{{ row.original.age }} years</b></template>
         <template #age-header="{ column }"><i>How old ({{ column.id }})</i></template>
         ${table}
       </DataTableRoot>`,
      () => ({ data: people(2), columns }),
    )
    expect(heads(container)).toEqual(["Name", "How old (age)"])
    expect(cells(container, "age")).toEqual(["20 years", "27 years"])
    expect(cells(container, "name")).toEqual(["Person 00", "Person 01"])
  })

  it("win over the column's own cell and header", () => {
    const own: DataTableColumns<Person> = [
      { accessorKey: "name", header: () => "own", cell: () => "own" },
    ]
    const { container } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns">
         <template #name-header>slot</template>
         <template #name-cell>slot</template>
         ${table}
       </DataTableRoot>`,
      () => ({ data: people(1), columns: own }),
    )
    expect(heads(container)).toEqual(["slot"])
    expect(cells(container, "name")).toEqual(["slot"])
  })

  it("#header draws every header that is plain text, and no other", () => {
    const mixed: DataTableColumns<Person> = [
      { id: "mark", header: () => "own", cell: "x" },
      { header: "Group", columns: [{ accessorKey: "name" }] },
      { accessorKey: "age", header: "Age" },
    ]
    const { container } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns">
         <template #header="{ column }">[{{ column.id }}]</template>
         ${table}
       </DataTableRoot>`,
      () => ({ data: people(1), columns: mixed }),
    )
    expect(heads(container).filter(Boolean)).toEqual([
      "Group",
      "own",
      "[name]",
      "[age]",
    ])
  })

  it("name a nested key as TanStack does", () => {
    const { container } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns">
         <template #user_city-cell="{ getValue }">{{ getValue() }}!</template>
         ${table}
       </DataTableRoot>`,
      () => ({
        data: [{ id: "1", user: { city: "Oslo" } }],
        columns: [{ accessorKey: "user.city", header: "City" }],
      }),
    )
    expect(cells(container, "user_city")).toEqual(["Oslo!"])
  })

  it("turn on what a piece in a header slot needs, also on the server", async () => {
    const template = `<DataTableRoot :data="data" :columns="columns" :initial-state="{ sorting: [{ id: 'name', desc: true }] }">
       <template #header>
         <DataTableColumnHeader><DataTableColumnTitle /><DataTableColumnSortMenu /></DataTableColumnHeader>
       </template>
       ${table}
     </DataTableRoot>`
    const setup = () => ({ data: people(3), columns })
    const { container } = mountTemplate(template, setup, header)
    expect(captured.table.options.enableSorting).toBe(true)
    expect(cells(container, "name")[0]).toBe("Person 02")

    const html = await renderToString(
      createSSRApp({ components: { ...pieces, ...header }, setup, template }),
    )
    expect(html.indexOf("Person 02")).toBeLessThan(html.indexOf("Person 00"))
  })

  it("follow state of the page, and redraw only their own cells", async () => {
    const unit = ref("years")
    let nameDraws = 0
    const { container, getByText } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns">
         <template #age-cell="{ row }">{{ row.original.age }} {{ unit }}</template>
         ${table}
       </DataTableRoot>
       <button @click="unit = 'yrs'">short</button>`,
      () => ({
        data: people(2),
        unit,
        columns: [
          {
            accessorKey: "name",
            cell: () => (nameDraws++, h("span", "n")),
          },
          { accessorKey: "age" },
        ],
      }),
    )
    const before = nameDraws
    await fireEvent.click(getByText("short"))
    expect(cells(container, "age")).toEqual(["20 yrs", "27 yrs"])
    expect(nameDraws).toBe(before)
  })
})
