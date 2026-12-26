import { nextTick, ref, shallowRef } from "vue"
import { describe, expect, it, vi } from "vitest"
import { fireEvent } from "@testing-library/vue"
import userEvent from "@testing-library/user-event"
import DataTablePagination from "@/components/niko-table/components/DataTablePagination.vue"
import { captured, columns, firstCells, mountTemplate, people } from "./helpers"

const tick = async () => {
  for (let i = 0; i < 4; i++) await nextTick()
}

const mountPaged = (
  attrs = "",
  setup: () => Record<string, unknown> = () => ({}),
  root = "",
) =>
  mountTemplate(
    `<DataTableRoot :data="data" :columns="columns" ${root}>
       <Capture /><DataTable><DataTableBody /></DataTable>
       <DataTablePagination ${attrs} />
     </DataTableRoot>`,
    () => ({ data: people(25), columns, ...setup() }),
    { DataTablePagination },
  )

const pageOf = () => captured.table.atoms.pagination.get()

describe("DataTablePagination", () => {
  it("shows the range and moves both ways", async () => {
    const onNext = vi.fn()
    const { container, getByRole, getByText } = mountPaged(
      `@next-page="onNext"`,
      () => ({ onNext }),
    )
    expect(getByText("1-10 of 25 items")).toBeTruthy()
    expect(getByText("of 3 pages")).toBeTruthy()
    const previous = () =>
      getByRole("button", { name: /previous page/ }) as HTMLButtonElement
    const next = () =>
      getByRole("button", { name: /next page/ }) as HTMLButtonElement
    expect(previous().disabled).toBe(true)

    await fireEvent.click(next())
    expect(onNext).toHaveBeenCalledWith(1)
    await fireEvent.click(next())
    expect(getByText("21-25 of 25 items")).toBeTruthy()
    expect(firstCells(container)).toHaveLength(5)
    expect(next().disabled).toBe(true)

    await fireEvent.click(previous())
    expect(getByText("11-20 of 25 items")).toBeTruthy()
  })

  it("goes to a typed page, and drops one that does not exist", async () => {
    const { getByLabelText, getByText } = mountPaged()
    const input = getByLabelText(/^Page \d+ of/) as HTMLInputElement
    await fireEvent.update(input, "3")
    await fireEvent.blur(input)
    expect(getByText("21-25 of 25 items")).toBeTruthy()

    await fireEvent.update(input, "9")
    await fireEvent.blur(input)
    await tick()
    expect(getByText("21-25 of 25 items")).toBeTruthy()
    expect(input.value).toBe("3")
  })

  it("keeps the first row in view when the page size changes", async () => {
    const user = userEvent.setup()
    const onSize = vi.fn()
    const { getByRole, findByRole, getByText } = mountPaged(
      `:page-size-options="[5, 10]" @page-size-change="onSize"`,
      () => ({ onSize }),
    )
    captured.table.setPageIndex(2)
    await tick()
    getByRole("combobox").focus()
    await user.keyboard("{Enter}")
    await findByRole("option", { name: "5" })
    getByRole("listbox", { name: "Select page size" })
    await user.keyboard("{ArrowUp}{Enter}")
    await tick()
    expect(getByText("21-25 of 25 items")).toBeTruthy()
    expect(pageOf()).toEqual({ pageIndex: 4, pageSize: 5 })
    expect(onSize).toHaveBeenCalledWith(5, 4)
  })

  it("falls back to the last page when rows go away", async () => {
    const data = shallowRef(people(25))
    const { getByText } = mountPaged("", () => ({ data }))
    captured.table.setPageIndex(2)
    data.value = people(12)
    await tick()
    expect(getByText("11-12 of 12 items")).toBeTruthy()
  })

  it("does not name a page past the last one when nothing is found", async () => {
    const data = shallowRef(people(25))
    const { getByRole, getByText } = mountPaged("", () => ({ data }))
    captured.table.setPageIndex(1)
    data.value = []
    await tick()
    const box = getByRole("spinbutton") as HTMLInputElement
    expect(box.value).toBe("1")
    expect(getByText("of 1 pages")).toBeTruthy()
  })

  it("asks a parent that holds the page once, not in a loop", async () => {
    const onPage = vi.fn()
    mountPaged(
      "",
      () => ({ held: { pageIndex: 9, pageSize: 10 }, onPage }),
      `:pagination="held" @update:pagination="onPage"`,
    )
    for (let i = 0; i < 20; i++) await nextTick()
    expect(onPage).toHaveBeenCalledTimes(1)
  })

  it("counts rows that arrive later", async () => {
    const data = ref(people(0))
    const { getByText } = mountPaged("", () => ({ data }))
    expect(getByText("0 items")).toBeTruthy()
    data.value.push(...people(11))
    await tick()
    expect(getByText("1-10 of 11 items")).toBeTruthy()
    expect(getByText("of 2 pages")).toBeTruthy()
  })

  it("holds still while fetching, and counts for a server", () => {
    const { getByRole, getByText } = mountPaged(
      `is-fetching :total-count="95"`,
      undefined,
      `:config="{ manualPagination: true, pageCount: 10 }"`,
    )
    expect(getByText("1-10 of 95 items")).toBeTruthy()
    for (const name of [/previous page/, /next page/]) {
      expect(
        (getByRole("button", { name }) as HTMLButtonElement).disabled,
      ).toBe(true)
    }
  })

  it("keeps the focus while the next page loads, and does nothing then", async () => {
    const isFetching = ref(false)
    const onNext = vi.fn()
    const { getByRole, getByLabelText } = mountPaged(
      `:is-fetching="isFetching" @next-page="onNext"`,
      () => ({ isFetching, onNext }),
    )
    for (const control of [
      getByRole("button", { name: /next page/ }),
      getByLabelText(/^Page \d+ of/),
    ]) {
      control.focus()
      isFetching.value = true
      await tick()
      expect((control as HTMLButtonElement).disabled).toBe(false)
      expect(control.getAttribute("aria-disabled")).toBe("true")
      await fireEvent.click(control)
      isFetching.value = false
      await tick()
      expect(document.activeElement).toBe(control)
      expect(control.getAttribute("aria-disabled")).toBeNull()
    }
    expect(onNext).not.toHaveBeenCalled()
  })

  it("starts at a page size that is one of the options", async () => {
    mountPaged(`:page-size-options="[5, 20]"`)
    await tick()
    expect(pageOf().pageSize).toBe(5)
    mountPaged(`:default-page-size="20" :page-size-options="[5, 20]"`)
    await tick()
    expect(pageOf().pageSize).toBe(20)
  })

  it("shares no id between two tables on a page", () => {
    const { container } = mountTemplate(
      `<DataTableRoot v-for="n in 2" :key="n" :data="data" :columns="columns">
         <DataTablePagination />
       </DataTableRoot>`,
      () => ({ data: people(25), columns }),
      { DataTablePagination },
    )
    const ids = [...container.querySelectorAll("[id]")].map(el => el.id)
    expect(ids.length).toBeGreaterThan(2)
    expect(new Set(ids).size).toBe(ids.length)
    for (const label of container.querySelectorAll("label")) {
      expect(container.querySelector(`#${CSS.escape(label.htmlFor)}`)).toBe(
        label.parentElement!.querySelector("input"),
      )
    }
  })
})
