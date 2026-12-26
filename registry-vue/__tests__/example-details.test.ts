import { expect, it } from "vitest"
import { fireEvent, render, screen, within } from "@testing-library/vue"
import FacetedTable from "../../src/registry/vue/examples/niko-table/faceted.vue"
import TreeTable from "../../src/registry/vue/examples/niko-table/tree-table.vue"
import { firstCells } from "./helpers"

it("puts the table back as it started", async () => {
  const { container } = render(FacetedTable)
  const before = firstCells(container)
  await fireEvent.update(screen.getByLabelText("Search table"), "macbook")
  await expect
    .poll(() => firstCells(container).length)
    .toBeLessThan(before.length)
  await fireEvent.click(screen.getByRole("button", { name: "Reset All State" }))
  await expect.poll(() => firstCells(container)).toEqual(before)
})

it("deletes the picked tasks, with the ones under them", async () => {
  const { container } = render(TreeTable)
  const row = container.querySelector<HTMLElement>("tbody tr[data-row-id]")!
  const name = "Website Redesign"
  expect(row.textContent).toContain(name)
  await fireEvent.click(within(row).getByRole("checkbox"))
  await fireEvent.click(screen.getByRole("button", { name: "Delete Selected" }))
  expect(container.querySelector("tbody")!.textContent).not.toContain(name)
  expect(screen.queryByRole("button", { name: "Delete Selected" })).toBeNull()
})
