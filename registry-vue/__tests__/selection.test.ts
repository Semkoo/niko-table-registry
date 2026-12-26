import { computed, nextTick, ref } from "vue"
import { describe, expect, it, vi } from "vitest"
import { screen } from "@testing-library/vue"
import userEvent from "@testing-library/user-event"
import DataTableSelectionBar from "@/components/niko-table/components/DataTableSelectionBar.vue"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import { captured, columns, mountTemplate, people } from "./helpers"

describe("the selection bar", () => {
  const mountBar = (attrs: string, setup: Record<string, unknown> = {}) =>
    mountTemplate(
      `<DataTableSelectionBar ${attrs}><button>Delete</button></DataTableSelectionBar>`,
      () => setup,
      { DataTableSelectionBar },
    )

  it.each([
    [1, "1row selected"],
    [2, "2rows selected"],
  ])("says how many rows are selected (%i)", (count, text) => {
    const { container } = mountBar(`:selected-count="${count}"`)
    expect(container.textContent).toContain(text)
    expect(screen.getByRole("button", { name: "Delete" })).toBeTruthy()
    // No one listens to it.
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull()
  })

  it("is hidden when nothing is selected", () => {
    const { container } = mountBar(`:selected-count="0"`)
    expect(container.textContent).toBe("")
  })

  it("emits clear", async () => {
    const onClear = vi.fn()
    mountBar(`:selected-count="1" @clear="onClear"`, { onClear })
    await userEvent.click(screen.getByRole("button", { name: "Clear" }))
    expect(onClear).toHaveBeenCalledOnce()
  })

  it("follows a selection you own, and clears it", async () => {
    const selection = ref<Record<string, boolean>>({ p1: true })
    const count = computed(() => Object.keys(selection.value).length)
    const { container } = mountTemplate(
      `<DataTableRoot :data="data" :columns="columns" v-model:row-selection="selection">
         <Capture /><Selectable />
         <DataTableSelectionBar :selected-count="count" @clear="selection = {}" />
       </DataTableRoot>`,
      () => ({ data: people(3), columns, selection, count }),
      { DataTableSelectionBar },
    )
    captured.table.getRow("p2").toggleSelected()
    await nextTick()
    expect(container.textContent).toContain("rows selected")
    await userEvent.click(screen.getByRole("button", { name: "Clear" }))
    expect(captured.table.atoms.rowSelection.get()).toEqual({})
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull()
  })
})

describe("Shift", () => {
  it("selects a range in the order shown, without rows that cannot be", async () => {
    let toggle!: ReturnType<typeof useDataTable>["toggleRowSelection"]
    const onRows = vi.fn()
    mountTemplate(
      `<DataTableRoot :data="data" :columns="columns" :enable-row-selection="rule" @row-selection="onRows">
         <Capture /><Selectable /><Sortable /><Toggle />
       </DataTableRoot>`,
      () => ({
        data: people(5),
        columns,
        onRows,
        rule: (row: { id: string }) => row.id !== "p2",
      }),
      {
        Toggle: {
          setup() {
            toggle = useDataTable().toggleRowSelection
            return () => null
          },
        },
      },
    )
    await nextTick()
    // Nothing changed yet.
    expect(onRows).not.toHaveBeenCalled()
    // 4 3 2 1 0
    captured.table.setSorting([{ id: "name", desc: true }])
    await nextTick()
    toggle("p4", false)
    toggle("p1", true)
    expect(Object.keys(captured.table.atoms.rowSelection.get()).sort()).toEqual(
      ["p1", "p3", "p4"],
    )
    await nextTick()
    expect(onRows).toHaveBeenCalledTimes(1)
  })
})
