import { describe, expect, it } from "vitest"
import { render, screen, waitFor } from "@testing-library/vue"
import userEvent from "@testing-library/user-event"
import { nextTick, shallowRef } from "vue"
import DataTableViewMenu from "@/components/niko-table/components/DataTableViewMenu.vue"
import TableFacetedFilterContent from "@/components/niko-table/filters/TableFacetedFilterContent.vue"
import { columns, mountTemplate, people } from "./helpers"

const highlighted = () =>
  document.querySelector("[role=option][data-highlighted]")?.textContent?.trim()
const settle = async () => {
  for (let i = 0; i < 5; i++) await nextTick()
}

describe("the highlighted choice stays when new rows arrive", () => {
  it("in a faceted filter", async () => {
    // As when a server answers: the same picks and choices, in new objects.
    const props = () => ({
      title: "Category",
      options: ["A", "B", "C"].map(value => ({ label: value, value })),
      selectedValues: new Set(["A"]),
    })
    const { rerender } = render(TableFacetedFilterContent, { props: props() })
    await userEvent.click(screen.getByRole("combobox"))
    await userEvent.keyboard("{ArrowDown}{ArrowDown}")
    const before = highlighted()
    expect(before).not.toBe("A")
    await rerender(props())
    await settle()
    expect(highlighted()).toBe(before)
  })

  it("in the view menu", async () => {
    const data = shallowRef(people(3))
    mountTemplate(
      `<DataTableRoot :data="data" :columns="columns"><DataTableViewMenu /></DataTableRoot>`,
      () => ({ data, columns }),
      { DataTableViewMenu },
    )
    await userEvent.click(screen.getByRole("combobox"))
    await waitFor(() => expect(highlighted()).toBeTruthy())
    const first = highlighted()
    await userEvent.keyboard("{ArrowDown}")
    const before = highlighted()
    expect(before).not.toBe(first)
    data.value = people(4)
    await settle()
    expect(highlighted()).toBe(before)
  })
})
