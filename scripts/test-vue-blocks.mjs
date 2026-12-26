/**
 * What a person does on each Vue block: its row menu, panels, forms and bulk
 * actions. Run by test-vue-previews.mjs, which also opens every popup, on the
 * block's own page (`/view/vue/<name>`) at desktop and at phone width.
 */
import { expect } from "playwright/test"

const WAIT = 5_000
const button = (page, name) => page.getByRole("button", { name, exact: true })
const rowsOf = page => page.locator("tbody tr[data-row-id]")
/** The line under the table that says what was just done. */
const says = (page, text) =>
  expect(page.locator("[aria-live=polite]").getByText(text)).toBeVisible({
    timeout: WAIT,
  })

/** Right-click a row, then go through its menu by name. */
async function pick(page, row, ...path) {
  // A sheet that is still closing would take the click, and Playwright's next
  // tries scroll the wide row sideways for good.
  await expect(
    page.locator("[data-slot$=-overlay], [role=dialog]"),
  ).toHaveCount(0)
  // Not under the sticky header, and with its left edge in view.
  await row.evaluate(el =>
    el.scrollIntoView({ block: "center", inline: "start" }),
  )
  await row.click({ button: "right", position: { x: 60, y: 10 } })
  for (const name of path)
    await page.getByRole("menuitem", { name, exact: true }).click()
  await expect(page.getByRole("menu")).toHaveCount(0)
}
/** Tick the first `count` rows, by keyboard. */
async function select(page, count) {
  for (let i = 0; i < count; i++)
    await rowsOf(page).nth(i).getByRole("checkbox").press("Space")
}
/** Choose from a shadcn-vue Select by its label. */
async function choose(page, label, option) {
  await page.getByLabel(label, { exact: true }).click()
  await page.getByRole("option", { name: option, exact: true }).click()
}

export const BLOCKS = {
  async "customers-table"(page) {
    const rows = rowsOf(page)
    // The panel, from a click on the row, and focus back when it closes.
    await rows.first().getByText("Viktor Quist").click()
    const panel = page.getByRole("dialog")
    await expect(panel.getByText("cus_001")).toBeVisible()
    await button(panel, "Cancel subscription").click()
    await expect(panel.getByText("churned")).toBeVisible()
    await expect(button(panel, "Cancel subscription")).toBeDisabled()
    await page.keyboard.press("Escape")
    await panel.waitFor({ state: "detached", timeout: WAIT })
    await says(page, "Cancelled Viktor Quist's subscription")

    await pick(page, rows.nth(1), "View customer")
    await expect(panel.getByText("uma.jansen@example.com")).toBeVisible()
    await button(panel, "Close").click()
    await panel.waitFor({ state: "detached", timeout: WAIT })

    await select(page, 2)
    await button(page, "Email selected").click()
    await says(page, "Emailed 2 customers")

    const add = button(page, "Add customer")
    await add.press("Enter")
    await panel.getByLabel("Name").fill("Robin Example")
    await button(panel, "Add customer").click()
    // The browser asks for the email, and nothing is added.
    await expect(panel.getByLabel("Work email")).toBeFocused()
    await panel.getByLabel("Work email").fill("robin@example.com")
    await choose(page, "Plan", "Scale")
    await choose(page, "Region", "Europe")
    await panel.getByLabel("Seats").fill("12")
    await page.keyboard.press("Enter")
    await panel.waitFor({ state: "detached", timeout: WAIT })
    await expect(add).toBeFocused()
    for (const text of ["Robin Example", "Scale", "Trial", "1 of 12", "Europe"])
      await expect(rows.first()).toContainText(text, { ignoreCase: true })
  },

  async "orders-table"(page) {
    const rows = rowsOf(page)
    const open = button(page, "Show items in order #4868")
    await open.press("Enter")
    await expect(page.getByText("Subtotal")).toBeVisible()
    await button(page, "Hide items in order #4868").press("Enter")
    await expect(page.getByText("Subtotal")).toHaveCount(0)

    await pick(page, rows.first(), "Mark as shipped")
    await says(page, "Order #4868 marked as shipped")
    await expect(rows.first()).toContainText("shipped")
    await select(page, 5)
    // Of the five, the first has shipped and the last was refunded.
    await button(page, "Mark 3 as shipped").click()
    await says(page, "3 orders marked as shipped")
    await pick(page, rows.first(), "Refund order")
    await says(page, "Refunded $443.88 for #4868")
  },

  async "invoices-table"(page) {
    const rows = rowsOf(page)
    const overdue = button(page, "Collapse the overdue group")
    await expect(rows).toHaveCount(45)
    await overdue.press("Enter")
    await expect(rows).toHaveCount(40)
    await button(page, "Expand the overdue group").press("Enter")
    const invoice = rows.filter({ hasText: "INV-2026-0104" })

    await pick(page, invoice, "Send reminder")
    await says(page, "Reminder sent to")
    await pick(page, invoice, "Void invoice")
    await says(page, "INV-2026-0104 voided")
    await expect(page.getByText("· 3 invoices")).toBeVisible()

    await rows
      .filter({ hasText: "INV-2026-0111" })
      .getByRole("checkbox")
      .press("Space")
    await button(page, "Mark as paid").click()
    await says(page, "INV-2026-0111 marked as paid")
    await expect(page.getByText("· 23 invoices")).toBeVisible()

    const group = button(page, "Group by status")
    await expect(group).toHaveAttribute("aria-pressed", "true")
    await group.click()
    await expect(rows).toHaveCount(40)
    // And back on, from the Status column's menu.
    await page
      .getByRole("columnheader", { name: "Status" })
      .getByRole("button")
      .click()
    await page.getByRole("menuitem", { name: "Group by" }).click()
    await expect(group).toHaveAttribute("aria-pressed", "true")
  },

  async "shipments-table"(page) {
    const rows = rowsOf(page)
    const header = name => page.getByRole("columnheader", { name })
    const fromMenu = async (name, item) => {
      await header(name).scrollIntoViewIfNeeded()
      await header(name).getByRole("button").first().click()
      await page.getByRole("menuitem", { name: item }).click()
    }
    const handle = header("Tracking ID").getByRole("separator")
    const width = () =>
      header("Tracking ID").evaluate(el => el.getBoundingClientRect().width)
    const before = await width()
    await handle.press("ArrowRight")
    await expect.poll(width).toBeGreaterThan(before)

    // The first and the last column stay in view while the rest scrolls.
    const box = page.locator("[data-slot=table-container]")
    const left = id =>
      rows
        .first()
        .locator(`[data-col-id=${id}]`)
        .evaluate(el => Math.round(el.getBoundingClientRect().x))
    const pinned = [await left("tracking"), await left("actions")]
    await box.evaluate(el => el.scrollTo(300, 0))
    expect([await left("tracking"), await left("actions")]).toEqual(pinned)

    await fromMenu("Reference", "Hide")
    await expect(header("Reference")).toHaveCount(0)
    await fromMenu("Carrier", "Pin to Left")
    await page.reload()
    await expect(header("Reference")).toHaveCount(0)
    await expect(header("Carrier")).toHaveCSS("position", "sticky")
    await expect.poll(width).toBeGreaterThan(before)
    await button(page, "Reset layout").click()
    await expect(header("Reference")).toHaveCount(1)
    await expect.poll(width).toBe(before)

    const row = rows.filter({ hasText: "In transit" }).first()
    const id = await row.getAttribute("data-row-id")
    await pick(page, row, "Flag exception")
    await says(page, `${id} flagged as an exception`)
    await expect(page.getByText("3 exceptions")).toBeVisible()
  },

  async "team-table"(page) {
    const rows = rowsOf(page)
    const name = await rows.nth(1).locator(".truncate.font-medium").innerText()
    const isAdmin = /admin/i.test(await rows.nth(1).innerText())
    await pick(page, rows.nth(1), "Role", isAdmin ? "Viewer" : "Admin")
    await says(page, `${name} is now ${isAdmin ? "viewer" : "admin"}`)
    await pick(page, rows.nth(1), "Suspend")
    await says(page, `${name} suspended`)
    await pick(page, rows.nth(1), "Reactivate")
    await says(page, `${name} reactivated`)

    const invite = button(page, "Invite member")
    await invite.press("Enter")
    const dialog = page.getByRole("dialog")
    await dialog.getByLabel("Name").fill("Robin Example")
    await dialog.getByLabel("Work email").fill("not an address")
    await button(dialog, "Send invite").click()
    await expect(dialog.getByLabel("Work email")).toBeFocused()
    await dialog.getByLabel("Work email").fill("robin@example.com")
    await choose(page, "Role", "Viewer")
    await button(dialog, "Send invite").click()
    await dialog.waitFor({ state: "detached", timeout: WAIT })
    await expect(invite).toBeFocused()
    await expect(rows.first()).toContainText("Robin Example")
    await expect(rows.first()).toContainText("Pending invite")
    await expect(page.getByText("4 pending invites")).toBeVisible()

    // The second is the owner, who stays.
    await select(page, 2)
    await button(page, "Remove selected").click()
    await says(page, "Removed Robin Example")
    await expect(rows.first()).toContainText("owner")
  },

  async "tickets-table"(page) {
    const rows = rowsOf(page)
    const view = button(page, "Unassigned").first()
    await view.press("Enter")
    await expect(view).toHaveAttribute("aria-pressed", "true")
    // The toolbar's filter shows it, and clears it.
    await button(page, "Clear Assignee filter").click()
    await expect(button(page, "All")).toHaveAttribute("aria-pressed", "true")

    const row = rows.first()
    const id = await row.getAttribute("data-row-id")
    const isLow = /low/i.test(await row.innerText())
    await pick(page, row, "Priority", isLow ? "High" : "Low")
    await says(page, `${id} is now ${isLow ? "high" : "low"} priority`)
    await pick(page, row, "Mark as solved")
    await says(page, `Solved ${id}`)

    await select(page, 3)
    await button(page, "Assign to me").click()
    await says(page, "Assigned 3 tickets to Riley Park")
    await select(page, 3)
    await button(page, "Mark solved").click()
    await says(page, "Solved 3 tickets")
    await button(page, "Solved").click()
    await expect(rows.first()).toContainText("Met")
  },

  async "request-logs-table"(page) {
    const rows = rowsOf(page)
    const box = page.locator("[data-slot=table-container]")
    const total = page.getByText("Requests", { exact: true }).locator("+ span")
    await expect(total).toHaveText("5,000")
    await box.evaluate(el => el.scrollTo(0, el.scrollHeight))
    await expect(page.locator("tr[data-row-index='4999']")).toBeVisible()
    expect(await rows.count()).toBeLessThan(60)
    await box.evaluate(el => el.scrollTo(0, 0))
    await expect(page.locator("tr[data-row-index='0']")).toBeVisible()

    const first = rows.first()
    const id = await first.getAttribute("data-row-id")
    const sheet = page.getByRole("dialog")
    await first.click({ position: { x: 60, y: 10 } })
    await expect(sheet).toContainText(`Request ${id}`)
    await button(sheet, "Copy request ID").click()
    await page.keyboard.press("Escape")
    await expect(first.locator("[aria-haspopup=menu]")).toBeFocused()

    await pick(page, first, "Filter by this path")
    await expect(total).not.toHaveText("5,000")
    await button(page, "Reset").click()
    await expect(total).toHaveText("5,000")
  },

  async "transactions-table"(page) {
    const rows = rowsOf(page)
    const box = page.locator("[data-slot=table-container]")
    const loaded = text => page.getByText(`Loaded ${text}`)
    await expect(loaded("100 of 20,000")).toBeVisible()
    await box.evaluate(el => el.scrollTo(0, el.scrollHeight))
    await expect(loaded("200 of 20,000")).toBeVisible()
    expect(await rows.count()).toBeLessThan(60)

    // Another list starts at the top.
    await page.getByPlaceholder("Search description").fill("larkfield")
    await expect(loaded("100 of 867")).toBeVisible()
    await expect.poll(() => box.evaluate(el => el.scrollTop)).toBe(0)
    await button(page, "Reset").click()
    await expect(loaded("100 of 20,000")).toBeVisible()

    const first = rows.first()
    const id = await first.getAttribute("data-row-id")
    const category = await first.locator("[data-col-id=category]").innerText()
    await pick(page, first, "View details")
    const sheet = page.getByRole("dialog")
    await expect(sheet).toContainText(id)
    await button(sheet, "Copy transaction ID").click()
    await page.keyboard.press("Escape")
    await says(page, `Copied ${id}`)
    await pick(page, first, `Show only ${category}`)
    await expect(loaded("100 of 20,000")).toHaveCount(0)
    await button(page, "Reset").click()
    await expect(loaded("100 of 20,000")).toBeVisible()
  },

  async "backlog-table"(page) {
    const rows = rowsOf(page)
    const order = () =>
      rows.evaluateAll(all => all.map(row => row.dataset.rowId))
    const handles = button(page, "Drag to reorder")
    const [first, second, ...rest] = await order()

    // One place down with the keyboard, and back up with the mouse.
    await handles.first().focus()
    await page.keyboard.press("Space")
    await page.locator("[data-dnd-dragging]").first().waitFor()
    await page.keyboard.press("ArrowDown")
    await page.waitForTimeout(300)
    await page.keyboard.press("Space")
    await says(page, `${first} moved to position 2`)
    await expect.poll(order).toEqual([second, first, ...rest])

    const [from, to] = [
      await handles.nth(1).boundingBox(),
      await handles.first().boundingBox(),
    ]
    await page.mouse.move(from.x + 10, from.y + 10)
    await page.mouse.down()
    await page.mouse.move(from.x + 10, from.y - 5, { steps: 5 })
    await page.mouse.move(to.x + 10, to.y + 4, { steps: 10 })
    await page.waitForTimeout(200)
    await page.mouse.up()
    await says(page, `${first} moved to position 1`)
    await expect.poll(order).toEqual([first, second, ...rest])

    await pick(page, rows.first(), "Status", "In review")
    await says(page, `${first} is now in review`)
    await pick(page, rows.first(), "Move to bottom")
    await says(page, `${first} moved to position 18`)

    await page.getByPlaceholder("Search issues").fill("cart")
    await expect(handles).toHaveCount(0)
    await expect(
      page.getByRole("button", { name: /^Reordering .* is off/ }),
    ).toHaveCount(1)
  },

  async "inventory-grid"(page) {
    const rows = rowsOf(page)
    const cell = (column, row = 0) =>
      rows.nth(row).locator(`[data-cell-column=${column}]`)
    const bar = text => page.getByText(text, { exact: true })
    const save = button(page, "Save")

    // Type over a cell, as in a spreadsheet; Enter goes on to the next row.
    await cell("price").click()
    await page.keyboard.type("0")
    await page.keyboard.press("Enter")
    await expect(bar("Fix 1 invalid cell to save")).toBeVisible()
    await expect(save).toBeDisabled()
    await cell("price").click()
    await page.keyboard.type("12.5")
    await page.keyboard.press("Enter")
    await expect(cell("price")).toContainText("$12.50")
    await expect(bar("1 unsaved change")).toBeVisible()
    await save.click()
    await says(page, "Saved 1 change")
    await expect(bar("1 unsaved change")).toHaveCount(0)
    expect(
      await page.evaluate(
        () =>
          // Vue's box, or Svelte's.
          !!document.activeElement.closest(
            "[role=grid], [data-slot=data-grid]",
          ),
      ),
      "focus stays in the grid after a save",
    ).toBe(true)

    // The checkbox, and the category from its list.
    await cell("active").getByRole("checkbox").click()
    await cell("category").dblclick()
    await page.getByRole("option", { name: "Office" }).click()
    await expect(cell("category")).toContainText("Office")
    await expect(bar("1 unsaved change")).toBeVisible()
    await button(page, "Undo").click()
    await button(page, "Undo").click()
    await expect(bar("1 unsaved change")).toHaveCount(0)

    await pick(page, rows.first(), "Duplicate")
    await expect(rows.nth(1)).toHaveAttribute("data-row-id", "NEW-001")
    await pick(page, rows.nth(1), "Delete product")
    await expect(bar("1 unsaved change")).toHaveCount(0)
    await button(page, "Add product").click()
    await expect(page.locator("tr[data-row-id=NEW-002]")).toBeVisible()
    await button(page, "Discard").click()
    await says(page, "Discarded unsaved changes")
  },
}
