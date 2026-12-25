import { fireEvent, render, screen, within } from "@testing-library/svelte"
import userEvent from "@testing-library/user-event"
import { expect, it } from "vitest"
import AsideTable from "../../src/registry/svelte/examples/niko-table/aside.svelte"
import FacetedTable from "../../src/registry/svelte/examples/niko-table/faceted.svelte"
import RowSelectionTable from "../../src/registry/svelte/examples/niko-table/row-selection.svelte"
import { firstCells } from "./helpers"

const click = (name: string | RegExp) =>
  userEvent.click(screen.getByRole("button", { name }))

it("puts the table back as it started", async () => {
  const { container } = render(FacetedTable)
  const before = firstCells(container)
  await fireEvent.input(screen.getByLabelText("Search table"), {
    target: { value: "macbook" },
  })
  await expect.poll(() => firstCells(container)).toEqual(["MacBook Pro 16"])
  await click("Reset All State")
  await expect.poll(() => firstCells(container)).toEqual(before)
})

it("deletes the picked customers, also those on other pages", async () => {
  const { container } = render(RowSelectionTable)
  await userEvent.click(
    screen.getByRole("checkbox", { name: "Select John Doe" }),
  )
  expect(container.textContent).toContain("row selected")
  await click("Delete Selected")
  expect(container.querySelector("tbody")!.textContent).not.toContain(
    "John Doe",
  )
  await click("Select All")
  await click("Delete Selected")
  expect(screen.getByText("No customers found")).toBeTruthy()
  expect(screen.queryByRole("button", { name: "Delete Selected" })).toBeNull()
})

it("opens one panel at a time, and filters from the other", async () => {
  const { container } = render(AsideTable)
  const panel = (name: string) => screen.queryByRole("complementary", { name })
  await click("View Jane Smith")
  expect(panel("Customer")!.textContent).toContain("jane@techco.com")
  await click("Filters")
  expect(panel("Customer")).toBeNull()
  await userEvent.click(
    within(panel("Filters")!).getByRole("checkbox", { name: "TechCo" }),
  )
  expect(container.querySelectorAll("tbody tr[data-row-id]")).toHaveLength(1)
  // A click on the row itself opens it too.
  await userEvent.click(screen.getByText("jane@techco.com"))
  expect(panel("Filters")).toBeNull()
  await userEvent.click(
    within(panel("Customer")!).getByRole("button", { name: "Close" }),
  )
  expect(panel("Customer")).toBeNull()
})
