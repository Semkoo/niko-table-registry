import { nextTick, ref, shallowRef } from "vue"
import { describe, expect, it, vi } from "vitest"
import { captured, columns, firstCells, mountTemplate, people } from "./helpers"

const tick = async () => {
  await nextTick()
  await nextTick()
}

const table = (attrs: string) => `
  <DataTableRoot :data="data" :columns="columns" ${attrs}>
    <Capture /><Sortable /><Paginated /><Filterable />
    <DataTable><DataTableBody /></DataTable>
  </DataTableRoot>`

const base = { data: people(25), columns }

describe("state", () => {
  it("keeps its own when nothing is bound", async () => {
    const { container } = mountTemplate(table(""), () => base)
    captured.table.setSorting([{ id: "name", desc: true }])
    await tick()
    expect(firstCells(container)[0]).toBe("Person 24")
  })

  it("starts from initialState and config", () => {
    mountTemplate(
      table(
        `:initial-state="{ sorting: [{ id: 'age', desc: true }], pagination: { pageIndex: 1, pageSize: 5 } }" :config="{ initialPageSize: 7 }"`,
      ),
      () => base,
    )
    expect(captured.table.atoms.sorting.get()).toEqual([
      { id: "age", desc: true },
    ])
    expect(captured.table.atoms.pagination.get()).toEqual({
      pageIndex: 1,
      pageSize: 7,
    })
  })

  it("follows and updates a bound ref", async () => {
    const sorting = ref([{ id: "name", desc: true }])
    const { container } = mountTemplate(
      table(`v-model:sorting="sorting"`),
      () => ({ ...base, sorting }),
    )
    expect(firstCells(container)[0]).toBe("Person 24")

    sorting.value = []
    await tick()
    expect(firstCells(container)[0]).toBe("Person 00")

    captured.table.setSorting([{ id: "name", desc: true }])
    await tick()
    expect(sorting.value).toEqual([{ id: "name", desc: true }])
    expect(firstCells(container)[0]).toBe("Person 24")
  })

  it("follows a bound ref changed in place", async () => {
    const columnVisibility = ref<Record<string, boolean>>({})
    const { container } = mountTemplate(
      table(`v-model:column-visibility="columnVisibility"`),
      () => ({ ...base, columnVisibility }),
    )
    columnVisibility.value.name = false
    await tick()
    expect(container.querySelectorAll("tbody tr:first-child td")).toHaveLength(
      1,
    )
  })

  it("follows a rule added in place to a bound global filter", async () => {
    const rule = (value: string) => ({
      id: "name",
      value,
      operator: "ilike",
      variant: "text",
      filterId: value,
      joinOperator: "or",
    })
    const globalFilter = ref({ filters: [rule("01")], joinOperator: "or" })
    const { container } = mountTemplate(
      table(`v-model:global-filter="globalFilter"`),
      () => ({ ...base, globalFilter }),
    )
    expect(firstCells(container)).toEqual(["Person 01"])
    globalFilter.value.filters.push(rule("02"))
    await tick()
    expect(firstCells(container)).toEqual(["Person 01", "Person 02"])
  })

  it("tells a listener the new value and still works alone", async () => {
    const onSorting = vi.fn()
    const { container } = mountTemplate(
      table(`@update:sorting="onSorting"`),
      () => ({ ...base, onSorting }),
    )
    captured.table.setSorting(() => [{ id: "name", desc: true }])
    await tick()
    expect(onSorting).toHaveBeenCalledTimes(1)
    expect(onSorting).toHaveBeenCalledWith([{ id: "name", desc: true }])
    expect(firstCells(container)[0]).toBe("Person 24")
  })

  it.each([
    ["ref", ref],
    ["shallowRef", shallowRef],
  ])("applies two updates in one tick (%s)", async (_, makeRef) => {
    const columnVisibility = makeRef<Record<string, boolean>>({})
    mountTemplate(
      table(`v-model:column-visibility="columnVisibility"`),
      () => ({ ...base, columnVisibility }),
    )
    captured.table.getColumn("name")!.toggleVisibility(false)
    captured.table.getColumn("age")!.toggleVisibility(false)
    await tick()
    expect(columnVisibility.value).toEqual({ name: false, age: false })
    expect(captured.table.getVisibleLeafColumns()).toHaveLength(0)
  })

  it("shows the parent's value when the parent refuses or changes an update", async () => {
    const pagination = shallowRef({ pageIndex: 0, pageSize: 10 })
    const cap = (next: { pageIndex: number; pageSize: number }) => {
      if (next.pageIndex === 1) pagination.value = { ...next, pageSize: 5 }
    }
    const { container } = mountTemplate(
      table(`:pagination="pagination" @update:pagination="cap"`),
      () => ({ ...base, pagination, cap }),
    )
    captured.table.setPageIndex(2)
    await tick()
    expect(captured.table.atoms.pagination.get().pageIndex).toBe(0)
    expect(firstCells(container)).toHaveLength(10)

    captured.table.setPageIndex(1)
    await tick()
    expect(captured.table.atoms.pagination.get()).toEqual({
      pageIndex: 1,
      pageSize: 5,
    })
    expect(firstCells(container)[0]).toBe("Person 05")
  })
})
