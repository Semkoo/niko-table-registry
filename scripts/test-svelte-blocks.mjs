/**
 * Each Svelte block by itself (`/view/svelte/<name>`), at desktop and at phone
 * width: what test-vue-blocks.mjs does on Vue's, and that
 *
 * - the server's HTML has the rows the page shows;
 * - every popup opens by mouse and by keyboard, and gives focus back;
 * - focus is back in the page after a row's action, never lost;
 * - nothing scrolls the page sideways or logs an error or a warning.
 *
 * Run by test-svelte-previews.mjs.
 */
import assert from "node:assert/strict"
import { readdirSync } from "node:fs"
import { PHONE, TIMEOUT, checkPhoneWidth } from "./test-previews.mjs"
import { BLOCKS } from "./test-vue-blocks.mjs"
import { exercisePopups, rowsOf } from "./test-vue-previews.mjs"

export const blocks = readdirSync("src/registry/svelte/blocks")

/** The page as a new visitor has it: Firefox keeps the search on a reload. */
async function open(page, url) {
  await page.goto("about:blank")
  const response = await page.goto(url, { waitUntil: "load", timeout: TIMEOUT })
  await page
    .locator("[data-svelte-block][data-ready]")
    .waitFor({ timeout: TIMEOUT })
  return response
}

export async function checkBlock(page, url, name, viewport, script) {
  const view = `${url}/view/svelte/${name}`
  const sent =
    (await (await open(page, view)).text()).match(/data-row-id=/g)?.length ?? 0
  const root = page.locator("[data-svelte-block]")
  // The first of very many: how many are in view, only the browser knows.
  if (await page.locator("[data-slot=table-container][style*=height]").count())
    assert.ok(sent > 5 && sent < 60, `${sent} rows in the HTML`)
  else assert.equal(await rowsOf(root).count(), sent, "rows, and in the HTML")
  if (script) {
    await page.addScriptTag({ content: script })
    await page.addStyleTag({
      content:
        "*,*::before,*::after{animation:none!important;transition:none!important}",
    })
  }
  const popups = await exercisePopups(page, root, script)

  // As it was: a menu's check picks an item, which may sort the table.
  await open(page, view)
  // The last item of a row's menu, which may take the row away. Not the first
  // row's: a team's owner has none.
  await root
    .getByRole("button", { name: /^Open actions/ })
    .nth(1)
    .press("Enter")
  await page.getByRole("menuitem").last().waitFor()
  await page.keyboard.press("End")
  await page.keyboard.press("Enter")
  await page.getByRole("menu").waitFor({ state: "detached" })
  // A list from the server comes later.
  await page.waitForTimeout(1_000)
  assert.notEqual(
    await page.evaluate(() => document.activeElement.tagName),
    "BODY",
    "a row's action lost the focus",
  )

  await open(page, view)
  await BLOCKS[name](page)
  if (viewport === PHONE) await checkPhoneWidth(page)
  return `${popups} popups`
}
