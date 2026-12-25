/**
 * Each Svelte block by itself (`/view/svelte/<name>`), at desktop and at phone
 * width: what test-vue-blocks.mjs does on Vue's, and that
 *
 * - the server's HTML has the rows the page shows;
 * - every popup opens by mouse and by keyboard, and gives focus back;
 * - focus is back in the page after a row's action, never lost;
 * - nothing scrolls the page sideways or logs an error or a warning.
 *
 * On its page (`/svelte/blocks/<name>`) the preview, the code and the install
 * command work, and the switch leads to React's and Vue's.
 *
 * Run by test-svelte-previews.mjs.
 */
import assert from "node:assert/strict"
import { readdirSync } from "node:fs"
import { expect } from "playwright/test"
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
  await expect(page.locator("[role=menu]:focus-within")).toBeVisible()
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

  // The mouse still moves over the menu while it fades out.
  await open(page, view)
  const button = root.getByRole("button", { name: /^Open actions/ }).nth(1)
  await button.press("Enter")
  const item = page.locator("[role=menuitem]:not([data-disabled])").first()
  await item.hover()
  const { x, y } = await item.boundingBox()
  await page.keyboard.press("Escape")
  await page.mouse.move(x + 9, y + 9)
  await expect(page.getByRole("menu")).toHaveCount(0)
  await expect(button).toBeFocused()

  await open(page, view)
  await BLOCKS[name](page)
  if (viewport === PHONE) await checkPhoneWidth(page)
  return `${popups} popups`
}

/** The gallery: a card for each block, which shows it. */
export async function checkGallery(page, url) {
  // The website's host takes the last slash away, the local server does not.
  await page.route("**/view/svelte/*/?thumb", route =>
    route.continue({ url: route.request().url().replace("/?", "?") }),
  )
  await page.goto(`${url}/svelte/blocks`, { timeout: TIMEOUT })
  for (const name of blocks) {
    const card = page.locator(`a[href="/svelte/blocks/${name}"]`)
    await card.scrollIntoViewIfNeeded()
    await card
      .frameLocator("iframe")
      .locator("[data-svelte-block][data-ready]")
      .waitFor({ timeout: TIMEOUT })
  }
  await checkPhoneWidth(page)
  return `${blocks.length} blocks`
}

/** A block's page: the live view, the files, the command and the switch. */
export async function checkBlockPage(page, url, name) {
  await page.goto(`${url}/svelte/blocks/${name}`, { timeout: TIMEOUT })
  await page.locator("[data-block-preview]").scrollIntoViewIfNeeded()
  await page.locator("[data-block-stage][data-ready]").waitFor()
  await checkPhoneWidth(page)
  const files = page.locator(".block-code-panel figure")
  const { length } = readdirSync(`src/registry/svelte/blocks/${name}`, {
    recursive: true,
  }).filter(file => /\.\w+$/.test(file))
  await expect(files).toHaveCount(length)
  // Again until it works: the toolbar is not interactive at once.
  await expect(async () => {
    await page.getByRole("tab", { name: "Code" }).click()
    await expect(files.first()).toBeVisible({ timeout: 500 })
  }).toPass({ timeout: 5_000 })
  await checkPhoneWidth(page)
  await expect(page.locator("main")).toContainText(
    `shadcn-svelte@latest add https://niko-table.com/r-svelte/${name}.json`,
  )
  for (const twin of [`/blocks/${name}`, `/vue/blocks/${name}`])
    await expect(page.locator(`a[href="${twin}"]`).first()).toBeAttached()
  return `${length} files`
}
