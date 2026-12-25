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
  await row.scrollIntoViewIfNeeded()
  await row.click({ button: "right", position: { x: 60, y: 10 } })
  for (const name of path)
    await page.getByRole("menuitem", { name, exact: true }).click()
  await page.getByRole("menu").waitFor({ state: "detached", timeout: WAIT })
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
}
