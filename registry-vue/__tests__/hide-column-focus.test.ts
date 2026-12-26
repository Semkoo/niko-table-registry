/** Hiding a column removes the button that had focus: focus stays in the table. */
import { screen } from "@testing-library/vue"
import userEvent from "@testing-library/user-event"
import { h, nextTick } from "vue"
import { expect, it } from "vitest"
import DataTableColumnHideMenu from "@/components/niko-table/components/DataTableColumnHideMenu.vue"
import { captured, mountTemplate, people } from "./helpers"

const mount = () =>
  mountTemplate(
    `<DataTableRoot :data="data" :columns="columns">
      <Capture />
      <DataTable><DataTableHeader /><DataTableBody /></DataTable>
    </DataTableRoot>`,
    () => ({
      data: people(1),
      columns: [
        { accessorKey: "name", header: () => h(DataTableColumnHideMenu) },
        { accessorKey: "age", header: "Age" },
      ],
    }),
  )

it("moves focus to the table after Hide Column", async () => {
  const user = userEvent.setup()
  const { container } = mount()
  screen.getByRole("button", { name: "Hide column" }).focus()
  await user.keyboard("{Enter}")
  await user.click(await screen.findByRole("menuitem", { name: "Hide Column" }))
  await nextTick()
  expect(container.querySelectorAll("th")).toHaveLength(1)
  expect(document.activeElement).toBe(
    container.querySelector("[data-slot=table-container]"),
  )
})

it("takes no focus when nothing had it", async () => {
  const { container } = mount()
  captured.table.getColumn("name")!.toggleVisibility(false)
  await nextTick()
  await nextTick()
  expect(container.querySelectorAll("th")).toHaveLength(1)
  expect(document.activeElement).toBe(document.body)
})
