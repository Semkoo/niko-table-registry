/** The keyboard stays in the table when the control it is on goes away. */
import { nextTick, shallowRef, watch } from "vue"
import { describe, expect, it } from "vitest"
import { fireEvent, screen } from "@testing-library/vue"
import { columns, mountTemplate, people } from "./helpers"

const mount = () => {
  const data = shallowRef(people(3))
  const view = mountTemplate(
    `<input aria-label="Outside" />
     <DataTableRoot :data="data" :columns="columns" :get-row-id="row => row.id">
       <template #name-cell="{ row }">
         <button type="button" @click="remove(row.id)">Delete {{ row.id }}</button>
       </template>
       <DataTable><DataTableBody /></DataTable>
     </DataTableRoot>`,
    () => ({
      data,
      columns,
      remove: (id: string) =>
        (data.value = data.value.filter(row => row.id !== id)),
    }),
  )
  return { ...view, data }
}
const box = (container: Element) =>
  container.querySelector("[data-slot=table-container]")

describe("the focus", () => {
  it("goes to the table when its row is removed", async () => {
    const { container } = mount()
    const button = screen.getByRole("button", { name: "Delete p1" })
    button.focus()
    await fireEvent.click(button)
    await nextTick()
    expect(document.activeElement).toBe(box(container))
  })

  it("stays where the page put it when its row is removed", async () => {
    const { data } = mount()
    screen.getByRole("button", { name: "Delete p1" }).focus()
    // In the same update, once the row is gone.
    watch(data, () => screen.getByLabelText("Outside").focus(), {
      flush: "post",
      once: true,
    })
    data.value = data.value.filter(row => row.id !== "p1")
    await nextTick()
    await nextTick()
    expect(document.activeElement).toBe(screen.getByLabelText("Outside"))
  })

  it("stays where it is when another row is removed", async () => {
    const { data } = mount()
    for (const control of [
      screen.getByRole("button", { name: "Delete p2" }),
      screen.getByLabelText("Outside"),
    ]) {
      control.focus()
      data.value = data.value.slice(1)
      await nextTick()
      await nextTick()
      expect(document.activeElement).toBe(control)
    }
  })
})
