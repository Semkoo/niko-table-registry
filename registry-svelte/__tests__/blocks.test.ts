import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/svelte"
import userEvent from "@testing-library/user-event"
import type { Component } from "svelte"
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"
import { saveProducts } from "../../src/registry/svelte/blocks/inventory-grid/save-products"
import { startServer } from "./server"

vi.mock(
  import("../../src/registry/svelte/blocks/inventory-grid/save-products"),
  { spy: true },
)

const pages = import.meta.glob<Component>(
  "../../src/registry/svelte/blocks/*/*-{table,grid}.svelte",
  { eager: true, import: "default" },
)
const blockNames = Object.keys(pages).map(path => path.split("/").at(-2)!)
const pathOf = (name: string) =>
  Object.keys(pages).find(path => path.includes(`/${name}/`))!

/** Bits UI's menus wait for a frame or two. */
const settle = () => new Promise(resolve => setTimeout(resolve, 20))
/** What it says, as a browser shows it: a line break in the code is a space. */
const textOf = (element: Element) => element.textContent.replace(/\s+/g, " ")
async function mount(name: string) {
  const { container } = render(pages[pathOf(name)]!)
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
  const box = screen.getByRole("textbox", { name: /search/i })
  await userEvent.clear(box)
  if (text) await userEvent.type(box, text)
  await new Promise(resolve => setTimeout(resolve, 400))
}

beforeEach(() => localStorage.clear())

describe("the server's HTML", () => {
  let server: Awaited<ReturnType<typeof startServer>>
  beforeAll(async () => {
    server = await startServer()
  })
  afterAll(() => server.close())

  it.each(blockNames)(
    "%s has its rows, and the browser keeps them",
    async name => {
      // Group rows of your own are drawn again, see `hydrated`.
      const redraws = name === "invoices-table"
      const path = pathOf(name)
      const { html } = await server.hydrated(path, {}, undefined, redraws)
      expect(html).toContain("data-row-id=")
    },
    // The first one compiles every piece for the server.
    30_000,
  )
})

// row-actions.test.ts compares the menu behind the button with the right-click.
it.each(blockNames)("%s shows its rows without a warning", async name => {
  const warn = vi.spyOn(console, "warn")
  await mount(name)
  expect(rows().length).toBeGreaterThan(0)
  expect(document.querySelectorAll("button button")).toHaveLength(0)
  expect(warn).not.toHaveBeenCalled()
  warn.mockRestore()
})

/** The data and the wording come from React's block: the same, to the letter. */
const plain = {
  ...import.meta.glob("../../src/registry/svelte/blocks/*/*-{data,format}.ts", {
    eager: true,
  }),
} as Record<string, Record<string, unknown>>
const react = import.meta.glob(
  "../../src/registry/bases/base/blocks/*/*-{data,format}.ts",
  { eager: true },
) as typeof plain
it.each(Object.keys(plain))("%s holds what React's does", path => {
  const mine = plain[path]!
  const theirs = react[path.replace("/svelte/", "/bases/base/")]!
  for (const [name, value] of Object.entries(theirs)) {
    // React's shuffles with `sort`, so each browser version gets other people.
    if (name === "members" || name === "issues") continue
    // One number says it here: `countInvalid`.
    if (name === "hasInvalidCell") continue
    if (typeof value === "function")
      expect(mine[name], name).toBeTypeOf("function")
    else expect(mine[name], name).toEqual(value)
  }
})

// Copying through a hidden textarea, when the browser says no, would take the
// focus from the menu's button and not give it back.
it.each([
  "customers-table",
  "invoices-table",
  "orders-table",
  "request-logs-table",
  "shipments-table",
  "transactions-table",
])("%s copies without taking the focus", async name => {
  const writeText = vi.fn(() => Promise.reject(new Error("No")))
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  })
  Object.assign(document, { execCommand: () => false })
  await mount(name)
  const create = vi.spyOn(document, "createElement")
  await fireEvent.contextMenu(rows().at(-1)!)
  await fireEvent.click(await screen.findByRole("menuitem", { name: /^copy/i }))
  await settle()
  expect(writeText).toHaveBeenCalledTimes(1)
  expect(create.mock.calls.map(([tag]) => tag)).not.toContain("textarea")
  create.mockRestore()
})

it.each([
  ["backlog-table", ["Type", "Status"]],
  ["inventory-grid", ["Category"]],
  ["customers-table", ["Plan", "Status"]],
  ["invoices-table", ["Status"]],
  ["orders-table", ["Payment", "Fulfillment"]],
  ["request-logs-table", ["Method", "Status class", "Region"]],
  ["shipments-table", ["Status", "Carrier"]],
  ["team-table", ["Role", "Status"]],
  ["tickets-table", ["Priority", "Status", "Assignee"]],
])("%s counts the rows of each choice in a filter", async (name, titles) => {
  await mount(name)
  const toolbar = [
    ...document.querySelectorAll<HTMLElement>("button.border-dashed"),
  ]
  for (const title of titles) {
    await userEvent.click(toolbar.find(b => b.textContent.trim() === title)!)
    const options = await screen.findAllByRole("option")
    for (const option of options) expect(option.textContent).toMatch(/\d+\s*$/)
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("option")).toBeNull())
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
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Add customer",
      }),
    )
    await settle()
    expect(screen.getByText(/^37 customers/)).toBeTruthy()
    expect(rows()[0]!.textContent).toContain("Robin Example")
    expect(rows()[0]!.textContent).toContain("1 of 5")
    await click(/add customer/i)
    expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("")
  })
})

it("keeps the focus at the table when a button goes away with its work", async () => {
  const container = await mount("customers-table")
  const box = container.querySelector("[data-slot=table-container]")
  await userEvent.click(
    screen.getByRole("checkbox", { name: /select all customers/i }),
  )
  await click("Email selected")
  expect(document.activeElement).toBe(box)
  await search("quist")
  await click("Reset")
  expect(document.activeElement).toBe(box)
})

it.each([
  ["customers-table", "View customer", "Copy customer ID"],
  ["request-logs-table", "View details", "Copy request ID"],
])("%s says it copied for the last copy, and that sheet", async (...names) => {
  const [name, item, copy] = names
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: () => Promise.resolve() },
  })
  await mount(name)
  const isCopied = () => !!button(copy).querySelector(".lucide-check")
  const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
  await pick(rows()[0]!, item)
  await click(copy)
  await wait(1_000)
  await click(copy)
  await wait(800)
  expect(isCopied()).toBe(true)

  await userEvent.keyboard("{Escape}")
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  await pick(rows()[1]!, item)
  expect(isCopied()).toBe(false)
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
        text: textOf(toggle.closest("tr")!),
      }))
  const stat = (name: string) => textOf(screen.getByRole("group", { name }))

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

describe("shipments-table", () => {
  const LAYOUT = "shipments-table:layout"
  const SIZING = "shipments-table:sizing"
  const header = (label: string) =>
    [...document.querySelectorAll<HTMLElement>("th")].find(th =>
      th.textContent!.trim().startsWith(label),
    )
  const saved = () => JSON.parse(localStorage.getItem(LAYOUT) ?? "null")
  async function pickFromHeader(label: string, name: RegExp) {
    await fireEvent.keyDown(header(label)!.querySelector("button")!, {
      key: "Enter",
    })
    await settle()
    await userEvent.click(await screen.findByRole("menuitem", { name }))
    await settle()
  }
  function expectDefaults() {
    expect(header("Tracking ID")!.style.position).toBe("sticky")
    expect(header("Reference")).toBeTruthy()
    expect(header("Actions")!.style.right).toBe("0px")
  }

  it("stores nothing until something changes", async () => {
    await mount("shipments-table")
    expectDefaults()
    expect(header("Carrier")!.style.position).toBe("")
    expect(localStorage.getItem(LAYOUT)).toBeNull()
  })

  it("hides and unpins, remembers it, and resets", async () => {
    localStorage.setItem(SIZING, JSON.stringify({ route: 400 }))
    await mount("shipments-table")
    expect(header("Route")!.style.width).toBe("400px")
    await pickFromHeader("Reference", /hide/i)
    await pickFromHeader("Tracking ID", /unpin/i)
    expect(saved()).toEqual({
      pinning: { start: [], end: ["actions"] },
      visibility: { reference: false },
    })

    cleanup()
    await mount("shipments-table")
    expect(header("Reference")).toBeUndefined()
    expect(header("Tracking ID")!.style.position).toBe("")

    await click("Reset layout")
    expectDefaults()
    expect(header("Route")!.style.width).not.toBe("400px")
    expect(localStorage.getItem(LAYOUT)).toBeNull()
  })

  it.each([
    ["not json", "{not json"],
    ["an empty object", "{}"],
    ["wrong types", '{"pinning":{"start":"x","end":5},"visibility":[1]}'],
    ["a hidden row menu", '{"visibility":{"actions":false,"nope":false}}'],
  ])("falls back to the defaults for %s", async (_name, stored) => {
    localStorage.setItem(LAYOUT, stored)
    await mount("shipments-table")
    expectDefaults()
  })

  it("keeps the order of the pins, without what it does not know", async () => {
    localStorage.setItem(
      LAYOUT,
      '{"pinning":{"start":["status","nope","tracking","status"]}}',
    )
    await mount("shipments-table")
    const pinned = [...document.querySelectorAll("th")].slice(0, 2)
    expect(pinned.map(th => th.dataset.colId)).toEqual(["status", "tracking"])
  })

  it("counts, and follows the row menu", async () => {
    const container = await mount("shipments-table")
    expect(textOf(container)).toMatch(
      /16 in transit · 4 delivered today · 2 exceptions/,
    )
    const row = rows().find(row => row.textContent!.includes("In transit"))!
    await pick(row, "Mark delivered")
    expect(textOf(container)).toMatch(/15 in transit · 5 delivered today/)
  })
})

describe("team-table", () => {
  const pending = () =>
    Number(document.body.textContent!.match(/(\d+) pending invite/)![1])

  it("gives a member another role, and leaves the owner alone", async () => {
    await mount("team-table")
    const row = rows()[1]!
    const name = row.querySelector(".font-medium")!.textContent!
    const role = row.querySelectorAll("td")[2]!.textContent!.trim()
    const other = role === "admin" ? "Viewer" : "Admin"
    await pick(row, "Role", other)
    expect(document.body.textContent).toContain(
      `${name} is now ${other.toLowerCase()}`,
    )
    await fireEvent.contextMenu(rows()[0]!)
    for (const name of ["Role", "Suspend", "Remove member"])
      expect(
        (await screen.findByRole("menuitem", { name })).hasAttribute(
          "data-disabled",
        ),
      ).toBe(true)
  })

  it("sorts roles by rank, not A to Z", async () => {
    await mount("team-table")
    const sort = screen
      .getByRole("columnheader", { name: /^role/i })
      .querySelector("button")!
    await fireEvent.keyDown(sort, { key: "Enter" })
    await userEvent.click(await screen.findByRole("menuitem", { name: "Asc" }))
    const ranked = ["owner", "admin", "member", "viewer"]
    const ranks = rows().map(row =>
      ranked.indexOf(row.querySelectorAll("td")[2]!.textContent!.trim()),
    )
    expect(ranks[0]).toBe(0)
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b))
  })

  it("removes the selection, but never the owner", async () => {
    await mount("team-table")
    await userEvent.click(
      screen.getByRole("checkbox", { name: /select all members/i }),
    )
    await click("Remove selected")
    expect(screen.getByText("Removed 9 members")).toBeTruthy()
    expect(rows()[0]!.textContent).toContain("owner")
  })

  it("invites through the dialog, and again after a remount", async () => {
    await mount("team-table")
    const before = pending()
    await click("Invite member")
    await userEvent.type(screen.getByLabelText("Name"), "Robin Example")
    await userEvent.type(
      screen.getByLabelText("Work email"),
      "robin@example.com",
    )
    await click("Send invite")
    expect(pending()).toBe(before + 1)
    expect(document.body.textContent).toContain("Robin Example")
    cleanup()
    await mount("team-table")
    expect(pending()).toBe(before)
  })
})

describe("tickets-table", () => {
  it("shows a view, and the toolbar's filter says the same", async () => {
    await mount("tickets-table")
    const pressed = () =>
      screen
        .getAllByRole("button", { pressed: true })
        .map(view => view.textContent!.trim())
    expect(pressed()).toEqual(["All"])
    await click("Unassigned")
    expect(pressed()).toEqual(["Unassigned"])
    for (const row of rows()) expect(row.textContent).toContain("Unassigned")
    expect(button(/^Assignee.*Unassigned/)).toBeTruthy()
    await click("Reset")
    expect(pressed()).toEqual(["All"])
    await click("At risk")
    for (const row of rows()) expect(row.textContent).toMatch(/Breached|Due in/)
  })

  it("solves and assigns the selection", async () => {
    const container = await mount("tickets-table")
    const open = () => Number(container.textContent!.match(/(\d+) open ·/)![1])
    const before = open()
    await userEvent.click(
      screen.getByRole("checkbox", { name: /select all tickets/i }),
    )
    await click("Assign to me")
    expect(screen.getByText("Assigned 10 tickets to Riley Park")).toBeTruthy()
    for (const row of rows()) expect(row.textContent).toContain("Riley Park")
    await userEvent.click(
      screen.getByRole("checkbox", { name: /select all tickets/i }),
    )
    await click("Mark solved")
    expect(screen.getByText("Solved 10 tickets")).toBeTruthy()
    expect(open()).toBe(before - 10)
  })

  it("changes the priority from the submenu", async () => {
    await mount("tickets-table")
    const id = rows()[0]!.dataset.rowId!
    const isLow = /low/.test(rows()[0]!.textContent!)
    await pick(rows()[0]!, "Priority", isLow ? "High" : "Low")
    expect(
      screen.getByText(`${id} is now ${isLow ? "high" : "low"} priority`),
    ).toBeTruthy()
  })
})

describe("request-logs-table", () => {
  const total = () =>
    screen.getByText("Requests").nextElementSibling!.textContent

  it("draws only a window of the 5,000 rows, and filters them all", async () => {
    await mount("request-logs-table")
    expect(total()).toBe("5,000")
    expect(rows().length).toBeGreaterThan(0)
    expect(rows().length).toBeLessThan(200)

    await click(/^Status class/)
    await userEvent.click(await screen.findByRole("option", { name: /5xx/ }))
    await settle()
    const errors = Number(total()!.replace(",", ""))
    expect(errors).toBeGreaterThan(0)
    expect(errors).toBeLessThan(5000)
    expect(screen.getByText("Error rate").nextElementSibling!.textContent).toBe(
      "100.0%",
    )
    for (const row of rows())
      expect(
        row.querySelector("[data-col-id=status]")!.textContent!.trim(),
      ).toMatch(/^5\d\d$/)
  })

  it("filters by the path of a row, and finds a request by its id", async () => {
    await mount("request-logs-table")
    const path = rows()[0]!.querySelector("[data-col-id=path]")!.textContent!
    await pick(rows()[0]!, "Filter by this path")
    expect(screen.getByText(`Filtered to ${path.trim()}`)).toBeTruthy()
    const id = rows()[1]!.dataset.rowId!
    await search(id)
    expect(total()).toBe("1")
  })

  it("opens a request by a click on its row", async () => {
    await mount("request-logs-table")
    const id = rows()[0]!.dataset.rowId!
    await userEvent.click(rows()[0]!.querySelector("[data-col-id=path]")!)
    const sheet = await screen.findByRole("dialog")
    expect(sheet.textContent).toContain(`Request ${id}`)
  })
})

describe("transactions-table", () => {
  const loaded = (text: string) =>
    waitFor(() => expect(textOf(document.body)).toContain(`Loaded ${text}`), {
      timeout: 4_000,
    })
  const stat = (label: string) =>
    screen.getByText(label).nextElementSibling!.textContent

  it("loads 100 rows, then 100 more", async () => {
    await mount("transactions-table")
    await loaded("100 of 20,000")
    expect(stat("Current balance")).toBe("$74,686.00")
    await click("Load more")
    expect(screen.getByText("Loading more…")).toBeTruthy()
    await loaded("200 of 20,000")
    expect(rows().length).toBeLessThan(200)
  })

  it("asks the server for one category, with its totals", async () => {
    await mount("transactions-table")
    const everything = stat("Money out")
    await click(/^Category/)
    await userEvent.click(await screen.findByRole("option", { name: "Rent" }))
    await loaded("100 of 780")
    expect(stat("Money out")).not.toBe(everything)
    // Every option is still there, though the rows are all rent.
    expect(screen.getByRole("option", { name: "Salary" })).toBeTruthy()
    for (const row of rows()) expect(row.textContent).toContain("Rent")
  })

  it("filters from the row menu, like the toolbar does", async () => {
    await mount("transactions-table")
    const category = rows()[0]!
      .querySelector("[data-col-id=category]")!
      .textContent!.trim()
    await pick(rows()[0]!, `Show only ${category}`)
    expect(button(new RegExp(`^Category.*${category}`))).toBeTruthy()
    await waitFor(
      () => {
        for (const row of rows()) expect(row.textContent).toContain(category)
      },
      { timeout: 4_000 },
    )
  })

  it("searches once typing stops, and forgets a search taken back", async () => {
    await mount("transactions-table")
    await search("larkfield")
    await loaded("100 of 867")
    await search("")
    await loaded("100 of 20,000")
  })
})

describe("backlog-table", () => {
  const keys = () => rows().map(row => row.dataset.rowId!)
  /** Where the line is: the points of the rows above it fill the sprint. */
  function expectLine() {
    let points = 0
    const first = rows().findIndex(row => {
      points += parseInt(
        row.querySelector("[data-col-id=estimate]")!.textContent!,
      )
      return points > 40
    })
    expect(first).toBeGreaterThan(0)
    expect(
      rows().flatMap((row, i) =>
        row.textContent!.includes("Below the line") ? i : [],
      ),
    ).toEqual([first])
  }

  it("moves issues, and the line with them", async () => {
    await mount("backlog-table")
    const before = keys()
    expect(before).toHaveLength(18)
    expectLine()

    await pick(rows().at(-1)!, "Move to top")
    expect(keys()).toEqual([before.at(-1), ...before.slice(0, -1)])
    expect(
      screen.getByText(`${before.at(-1)} moved to position 1`),
    ).toBeTruthy()
    expectLine()

    await pick(rows()[0]!, "Move to bottom")
    expect(keys()).toEqual(before)
    await pick(rows()[0]!, "Remove from sprint")
    expect(keys()).toEqual(before.slice(1))
  })

  it("has no move to where an issue already is", async () => {
    await mount("backlog-table")
    const isOff = async (name: string) =>
      (await screen.findByRole("menuitem", { name })).hasAttribute(
        "data-disabled",
      )
    await fireEvent.contextMenu(rows()[0]!)
    expect(await isOff("Move to top")).toBe(true)
    expect(await isOff("Move to bottom")).toBe(false)
  })

  it("cannot be dragged while a search hides rows", async () => {
    await mount("backlog-table")
    const handles = (name: RegExp) => screen.queryAllByRole("button", { name })
    expect(handles(/drag to reorder/i)).toHaveLength(18)
    await search("cart")
    expect(rows()).toHaveLength(1)
    expect(handles(/drag to reorder/i)).toHaveLength(0)
    expect(handles(/reordering .* is off/i)).toHaveLength(1)
    // The row stays a row: dnd-kit does not make it the handle.
    expect(rows()[0]!.getAttribute("role")).toBeNull()
    await search("")
    expect(handles(/drag to reorder/i)).toHaveLength(18)
  })
})

describe("inventory-grid", () => {
  const stat = (label: string) =>
    screen.getAllByText(label).find(el => el.nextElementSibling)!
      .nextElementSibling!.textContent
  const cell = (column: string, row = 0) =>
    rows()[row]!.querySelector<HTMLElement>(`[data-cell-column="${column}"]`)!
  async function edit(column: string, value: string, row = 0) {
    await fireEvent.dblClick(cell(column, row))
    const input = cell(column, row).querySelector("input")!
    await fireEvent.input(input, { target: { value } })
    await fireEvent.keyDown(input, { key: "Enter" })
    await settle()
  }
  const unsaved = () => screen.queryByText(/^\d+ unsaved change/)?.textContent
  const saved = () =>
    waitFor(() => expect(screen.getByText(/^Saved/)).toBeTruthy(), {
      timeout: 3_000,
    })

  it("follows each edit with the totals, and takes them all back", async () => {
    await mount("inventory-grid")
    expect([stat("Products"), stat("Low stock")]).toEqual(["60", "9"])
    const value = stat("Inventory value")
    expect(unsaved()).toBeUndefined()

    await edit("stock", "0")
    expect(stat("Low stock")).toBe("10")
    expect(stat("Inventory value")).not.toBe(value)
    expect(cell("stock").textContent).toContain("Low stock")
    expect(unsaved()).toContain("1 unsaved change")
    await click("Discard")
    expect(unsaved()).toBeUndefined()
    expect(stat("Inventory value")).toBe(value)
  })

  it("adds, duplicates and deletes products", async () => {
    await mount("inventory-grid")
    const id = rows()[0]!.dataset.rowId!
    await pick(rows()[0]!, "Duplicate")
    expect(rows()[1]!.dataset.rowId).toBe("NEW-001")
    expect(cell("name", 1).textContent).toMatch(/\(copy\)/)
    await pick(rows()[0]!, "Delete product")
    expect(rows()[0]!.dataset.rowId).toBe("NEW-001")
    expect(unsaved()).toContain("2 unsaved changes")
    await click("Discard")
    expect(rows()[0]!.dataset.rowId).toBe(id)

    // Without a name and a price it cannot be saved yet.
    await click("Add product")
    expect(stat("Products")).toBe("61")
    expect(screen.getByText("Fix 2 invalid cells to save")).toBeTruthy()
    expect(button("Save").hasAttribute("disabled")).toBe(true)
  })

  it("has a SKU nobody can type in", async () => {
    await mount("inventory-grid")
    expect(cell("sku")).toBeNull()
  })

  it("saves only what is right, and keeps an edit made meanwhile", async () => {
    await mount("inventory-grid")
    await edit("price", "0")
    expect(screen.getByText("Fix 1 invalid cell to save")).toBeTruthy()
    await edit("price", "12.5")
    await click("Save")
    expect(screen.getByText("Saving 1 change…")).toBeTruthy()
    await edit("price", "9.99", 1)
    await saved()
    expect(unsaved()).toContain("1 unsaved change")

    // With the button that had it gone, the focus goes to the grid.
    await click("Discard")
    await edit("price", "11")
    await click("Save")
    await waitFor(() => expect(unsaved()).toBeUndefined(), { timeout: 3_000 })
    await settle()
    expect(document.activeElement).toBe(
      document.querySelector("[data-slot=data-grid]"),
    )
    await edit("price", "12.5")
    await click("Save")
    await waitFor(() => expect(unsaved()).toBeUndefined(), { timeout: 3_000 })

    // Back to what was saved: neither the first price nor the last one.
    await edit("price", "11")
    await click("Discard")
    expect(cell("price").textContent).toContain("$12.50")
    expect(unsaved()).toBeUndefined()
  })

  it("keeps the changes when the save fails", async () => {
    vi.mocked(saveProducts).mockRejectedValueOnce(new Error("offline"))
    await mount("inventory-grid")
    await edit("price", "12.5")
    await click("Save")
    expect(screen.getByText(/^Save failed/)).toBeTruthy()
    expect(unsaved()).toContain("1 unsaved change")
    await click("Save")
    await saved()
    expect(unsaved()).toBeUndefined()
  })
})
