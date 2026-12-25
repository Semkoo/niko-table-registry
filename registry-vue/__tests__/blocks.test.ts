import { cleanup, fireEvent, render, screen } from "@testing-library/vue"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Component } from "vue"
import { serverHtml } from "./helpers"

const pages = import.meta.glob<Component>(
  "../../src/registry/vue/blocks/*/*Table.vue",
  { eager: true, import: "default" },
)
const blockNames = Object.keys(pages).map(path => path.split("/").at(-2)!)
const pageOf = (name: string) =>
  Object.entries(pages).find(([path]) => path.includes(`/${name}/`))![1]

/** Reka's menus wait for a frame or two. */
const settle = () => new Promise(resolve => setTimeout(resolve, 20))
async function mount(name: string) {
  const { container } = render(pageOf(name))
  await settle()
  return container
}
const button = (name: string | RegExp) => screen.getByRole("button", { name })
const click = async (name: string | RegExp) => {
  await userEvent.click(button(name))
  await settle()
}
const rows = () => [
  ...document.querySelectorAll<HTMLElement>("tbody tr[data-row-id]"),
]
/** Right-clicks a row and picks from its menu, through the submenus. */
async function pick(row: Element, ...path: string[]) {
  await fireEvent.contextMenu(row)
  for (const name of path.slice(0, -1)) {
    const item = await screen.findByRole("menuitem", { name })
    item.focus()
    await fireEvent.keyDown(item, { key: "ArrowRight" })
  }
  await userEvent.click(
    await screen.findByRole("menuitem", { name: path.at(-1)! }),
  )
  await settle()
}
async function search(text: string) {
  await userEvent.type(screen.getByRole("textbox", { name: /search/i }), text)
  await new Promise(resolve => setTimeout(resolve, 400))
}

beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe.each(blockNames)("%s", name => {
  it("shows its rows without a warning, on the server too", async () => {
    const html = await serverHtml(pageOf(name))
    expect(html).toContain("data-row-id=")
    const warn = vi.spyOn(console, "warn")
    await mount(name)
    expect(rows().length).toBeGreaterThan(0)
    expect(document.querySelectorAll("button button")).toHaveLength(0)
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })
})

/** The data and the wording come from React's block: the same, to the letter. */
const plain = {
  ...import.meta.glob("../../src/registry/vue/blocks/*/*-{data,format}.ts", {
    eager: true,
  }),
} as Record<string, Record<string, unknown>>
const react = import.meta.glob(
  "../../src/registry/bases/base/blocks/*/*-{data,format}.ts",
  { eager: true },
) as typeof plain
it.each(Object.keys(plain))("%s holds what React's does", path => {
  const mine = plain[path]!
  const theirs = react[path.replace("/vue/", "/bases/base/")]!
  for (const [name, value] of Object.entries(theirs)) {
    if (typeof value === "function")
      expect(mine[name], name).toBeTypeOf("function")
    else expect(mine[name], name).toEqual(value)
  }
})

describe("customers-table", () => {
  it("counts what the search leaves", async () => {
    await mount("customers-table")
    expect(screen.getByText(/^36 customers/)).toBeTruthy()
    await search("zzz-no-match")
    expect(screen.getByText(/^0 customers/)).toBeTruthy()
    expect(screen.getByText("No matching customers")).toBeTruthy()
  })

  it("opens a panel that follows the customer, and cancels from it", async () => {
    await mount("customers-table")
    const row = rows().find(row => /active/.test(row.textContent!))!
    const name = row.querySelector(".font-medium")!.textContent!
    await userEvent.click(row.querySelector(".font-medium")!)
    const panel = await screen.findByRole("dialog", { name })
    await click("Cancel subscription")
    expect(panel.textContent).toContain("churned")
    expect(row.textContent).toContain("churned")
    expect(button("Cancel subscription").hasAttribute("disabled")).toBe(true)
  })

  it("does the same from the row menu, and emails the selection", async () => {
    await mount("customers-table")
    await pick(rows()[1]!, "Cancel subscription")
    expect(rows()[1]!.textContent).toContain("churned")
    await userEvent.click(
      screen.getByRole("checkbox", { name: /select all customers/i }),
    )
    await click("Email selected")
    expect(screen.getByText("Emailed 10 customers")).toBeTruthy()
    expect(screen.queryByRole("button", { name: "Email selected" })).toBeNull()
  })

  it("adds a customer from the form, which starts empty again", async () => {
    await mount("customers-table")
    await click(/add customer/i)
    await userEvent.type(screen.getByLabelText("Name"), "Robin Example")
    await userEvent.type(
      screen.getByLabelText("Work email"),
      "robin@example.com",
    )
    await click(/add customer/i)
    expect(screen.getByText(/^37 customers/)).toBeTruthy()
    expect(rows()[0]!.textContent).toContain("Robin Example")
    expect(rows()[0]!.textContent).toContain("1 of 5")
    await click(/add customer/i)
    expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("")
  })
})

describe("orders-table", () => {
  const toShip = () =>
    Number(screen.getByText("To ship").nextElementSibling!.textContent)

  it("opens a row to show its line items", async () => {
    await mount("orders-table")
    expect(screen.queryByText("Subtotal")).toBeNull()
    await userEvent.click(
      screen.getAllByRole("button", { name: /show items/i })[0]!,
    )
    expect(screen.getByText("Subtotal")).toBeTruthy()
    expect(button(/hide items/i)).toBeTruthy()
  })

  it("ships the paid ones of the selection, and says how many", async () => {
    await mount("orders-table")
    const before = toShip()
    await userEvent.click(
      screen.getByRole("checkbox", { name: /select all orders/i }),
    )
    await click(`Mark ${before} as shipped`)
    expect(toShip()).toBe(0)
    expect(screen.getByText(`${before} orders marked as shipped`)).toBeTruthy()
  })

  it("refunds from the row menu", async () => {
    await mount("orders-table")
    await pick(rows()[0]!, "Refund order")
    expect(rows()[0]!.textContent).toContain("refunded")
    expect(screen.getByText("Refunded $443.88 for #4868")).toBeTruthy()
  })
})

describe("invoices-table", () => {
  const groups = () =>
    screen
      .queryAllByRole("button", { name: /^(Collapse|Expand) the .* group$/ })
      .map(toggle => ({
        status: toggle.getAttribute("aria-label")!.split(" ")[2],
        text: toggle.closest("tr")!.textContent!,
      }))
  const stat = (name: string) =>
    screen.getByRole("group", { name }).textContent!

  it("groups by what needs attention first, with counts and totals", async () => {
    await mount("invoices-table")
    expect(groups().map(({ status }) => status)).toEqual([
      "overdue",
      "sent",
      "draft",
      "paid",
      "void",
    ])
    expect(groups()[0]!.text).toMatch(/· 5 invoices.*\$60,314\.00/)
    expect(screen.queryByRole("columnheader", { name: /status/i })).toBeNull()
    // The Status filter stays, though its column is hidden.
    expect(button(/^status/i)).toBeTruthy()

    await click("Group by status")
    expect(groups()).toEqual([])
    expect(screen.getByRole("columnheader", { name: /status/i })).toBeTruthy()
    expect(rows()).toHaveLength(40)
  })

  it("keeps the group rows whole when Amount is hidden", async () => {
    await mount("invoices-table")
    await userEvent.click(
      screen.getByRole("combobox", { name: "Toggle columns" }),
    )
    await userEvent.click(await screen.findByRole("option", { name: "Amount" }))
    await settle()
    expect(groups()[0]!.text).not.toContain("$")
    const cells = document.querySelectorAll("tbody tr:first-child td")
    expect(cells).toHaveLength(1)
    expect(cells[0]!.getAttribute("colspan")).toBe("5")
  })

  it("moves a paid invoice to its group, and the totals follow", async () => {
    await mount("invoices-table")
    await userEvent.click(
      screen.getByRole("checkbox", { name: "Select invoice INV-2026-0104" }),
    )
    await click("Mark as paid")
    expect(groups()[0]!.text).toContain("· 4 invoices")
    expect(stat("Overdue")).toContain("4 invoices")
    expect(stat("Paid this month")).toContain("6 invoices")
    expect(screen.getByText("INV-2026-0104 marked as paid")).toBeTruthy()
  })
})
