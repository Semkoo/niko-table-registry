import { describe, expect, it } from "vitest"
import { nextTick } from "vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import {
  captured,
  columns,
  firstCells,
  mountTemplate,
  people,
  type Person,
} from "./helpers"
import type { DataTableColumns } from "@/components/niko-table/types"

async function search(text: string, shown: DataTableColumns<Person>) {
  const { container } = mountTemplate(
    `<DataTableRoot :data="data" :columns="columns">
      <Capture /><DataTableSearchFilter />
      <DataTable><DataTableHeader /><DataTableBody /></DataTable>
    </DataTableRoot>`,
    () => ({ data: people(5), columns: shown }),
    { DataTableSearchFilter },
  )
  captured.table.setGlobalFilter(text)
  await nextTick()
  return firstCells(container)
}
const noFilter = (extra = {}) =>
  columns.map(column => ({
    ...column,
    enableColumnFilter: false,
    ...("accessorKey" in column && column.accessorKey === "name" && extra),
  })) as DataTableColumns<Person>

describe("a search", () => {
  it("reads a column with no filter only when enableGlobalFilter is true", async () => {
    expect(await search("person 03", noFilter())).toEqual([])
    const named = noFilter({ enableGlobalFilter: true })
    expect(await search("person 03", named)).toEqual(["Person 03"])
    expect(await search("41", named)).toEqual([]) // an age
  })
})
