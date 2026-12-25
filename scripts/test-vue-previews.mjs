#!/usr/bin/env node
/**
 * The Vue pages in a real browser: what test-previews.mjs and test-a11y.mjs do
 * for the React bases. Headless Chromium opens every docs page with a
 * `<VuePreview>` in the built site, at desktop and at phone width:
 *
 * - the table shows rows in the server's HTML, and becomes interactive;
 * - every popup opens by mouse and by keyboard, sits by its trigger, closes on
 *   Escape and gives focus back to its trigger;
 * - search, sort, paging, a filter, row selection, the CSV file, a side panel
 *   and the AI prompt (with a fake model) do what they say;
 * - popups and checkboxes pass `checkPattern` (WAI-ARIA roles, names, keys);
 * - the page does not scroll sideways and logs no error or warning.
 *
 * And React pages load no Vue code.
 *
 * Usage: pnpm build, then `node scripts/test-vue-previews.mjs`, or with
 *   --url http://localhost:4321 [--only <text>]
 */
import assert from "node:assert/strict"
import { readdirSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { chromium } from "playwright"
import { bundle, commandInPopover } from "./test-a11y.mjs"
import {
  DESKTOP,
  PHONE,
  POPUP,
  TIMEOUT,
  arg,
  checkAnchored,
  checkPhoneWidth,
  checkSidebar,
  startPreview,
} from "./test-previews.mjs"

const WAIT = 5_000
const EXAMPLES = "/vue/examples/"
const paths = [
  "/vue",
  ...readdirSync("src/content/docs/vue/examples").map(
    file => EXAMPLES + file.replace(".mdx", ""),
  ),
]

const rowsOf = root => root.locator("tbody tr:not(:has([data-slot=skeleton]))")
const popupOf = page => page.locator(POPUP).filter({ visible: true })

/** What each demo has, so a check that finds nothing fails. */
const FEATURES = {
  simple: [],
  basic: ["paging", "sort"],
  search: ["paging", "sort", "search"],
  "row-selection": ["paging", "sort", "search", "selection", "export"],
  faceted: ["paging", "sort", "search", "facet"],
  aside: ["paging", "sort", "search", "aside"],
  "filter-prompt": ["prompt", "paging", "sort", "search"],
}

/**
 * A stand-in for the browser's own AI, which needs a download first. The real
 * ones are gigabytes: `MODEL_HOSTS` must never be asked for one.
 */
const MODEL_HOSTS = /huggingface|hf\.co|mlc-ai|githubusercontent/
function fakeModel() {
  window.__modelStarts = 0
  const session = {
    clone: async () => session,
    prompt: async () => "category in Electronics\nprice < 1500",
    destroy() {},
  }
  window.LanguageModel = {
    availability: async () => "downloadable",
    create: async () => {
      window.__modelStarts++
      return session
    },
  }
}

/** Every button that opens something. */
async function exercisePopups(page, root, script) {
  const triggers = root.locator("button[aria-haspopup], button[role=combobox]")
  const count = await triggers.count()
  for (let i = 0; i < count; i++) {
    const trigger = triggers.nth(i)
    const name = await trigger.evaluate(
      el => el.getAttribute("aria-label") ?? el.textContent.trim(),
    )
    await page.evaluate(sel => {
      window.__prePopups = new Set(document.querySelectorAll(sel))
    }, POPUP)
    await trigger.scrollIntoViewIfNeeded()
    for (const how of ["click", "Enter"]) {
      if (how === "click") await trigger.click({ timeout: WAIT })
      else await trigger.press("Enter")
      await popupOf(page)
        .first()
        .waitFor({ timeout: WAIT })
        .catch(() => assert.fail(`"${name}" did not open by ${how}`))
      if (how === "click") {
        await checkAnchored(page, await trigger.elementHandle(), name)
        if (script) await checkAria(page, name)
      }
      if (await popupOf(page).count()) await page.keyboard.press("Escape")
      await page
        .waitForFunction(
          sel =>
            ![...document.querySelectorAll(sel)].some(el =>
              el.checkVisibility(),
            ),
          POPUP,
          { timeout: WAIT },
        )
        .catch(() => assert.fail(`"${name}" did not close on Escape`))
      await page
        .waitForFunction(
          el => document.activeElement === el,
          await trigger.elementHandle(),
          { timeout: WAIT },
        )
        .catch(() => assert.fail(`"${name}" did not get focus back`))
    }
  }
  return count
}

/** `checkPattern` on the open popup. It may close it, or pick an item. */
async function checkAria(page, name) {
  const problem = await page.evaluate(async sel => {
    const popup = [...document.querySelectorAll(sel)].find(
      el => !window.__prePopups.has(el) && el.checkVisibility(),
    )
    const pattern = popup.matches("[role=menu]")
      ? "menu"
      : popup.matches("[role=listbox]")
        ? "listbox"
        : "combobox"
    try {
      await window.__a11y.checkPattern(popup, pattern)
    } catch (error) {
      return `${pattern}: ${error.message ?? error}`
    }
  }, POPUP)
  const problems = problem?.split("\n").filter(line => line.startsWith("- "))
  const { expect } = commandInPopover
  const isByDesign =
    problem?.startsWith("combobox") &&
    problems.length === expect.length &&
    expect.every(want => problems.some(line => line.includes(want)))
  if (problem && !isByDesign) throw new Error(`"${name}" ${problem}`)
}

/** Use each feature the demo has, and look at the rows. */
async function exerciseFeatures(page, root, features, script) {
  const rows = rowsOf(root)
  const first = () => rows.first().innerText()

  // First: the box starts off, and its focus is part of the check.
  if (features.includes("prompt")) {
    const box = root.getByRole("textbox", { name: /^describe the filters/i })
    const total = await root.getByText(/ of \d+ items/).innerText()
    assert.equal(await box.isDisabled(), true)
    assert.equal(await page.evaluate(() => window.__modelStarts), 0)
    await root
      .getByRole("button", { name: "Download the model" })
      .press("Enter")
    await page.waitForFunction(
      el => document.activeElement === el,
      await box.elementHandle(),
      { timeout: WAIT },
    )
    await box.fill("electronics under 1500")
    await box.press("Enter")
    await root
      .getByRole("status")
      .filter({ hasText: "Category is Electronics; Price is less than 1500" })
      .waitFor({ timeout: WAIT })
    await root.getByText(total).waitFor({ state: "detached", timeout: WAIT })
    await root.getByRole("button", { name: "Undo" }).click()
    await root.getByText(total).waitFor({ timeout: WAIT })
  }

  if (features.includes("paging")) {
    const next = root.getByRole("button", { name: /next page/i })
    const before = await first()
    await next.click()
    await page.waitForFunction(
      ([el, text]) => el.querySelector("tbody tr").innerText !== text,
      [await root.elementHandle(), before],
      { timeout: WAIT },
    )
    await root.getByRole("button", { name: /previous page/i }).click()
  }

  if (features.includes("sort")) {
    const button = root.getByRole("button", { name: /^sort/i }).first()
    const cell = await button.evaluate(el => el.closest("th").cellIndex)
    const shown = async () =>
      rows.evaluateAll(
        (all, cell) => all.map(row => row.cells[cell].innerText),
        cell,
      )
    for (const [item, sign] of [
      [0, 1],
      [1, -1],
    ]) {
      await button.click()
      await page
        .locator("[role^=menuitem]:not([aria-disabled=true])")
        .nth(item)
        .click()
      await popupOf(page).first().waitFor({ state: "detached", timeout: WAIT })
      const values = await shown()
      assert.deepEqual(
        values,
        values.toSorted(
          (a, b) => sign * a.localeCompare(b, "en", { numeric: true }),
        ),
      )
    }
  }

  if (features.includes("search")) {
    const search = root.getByPlaceholder(/^search/i)
    await search.fill("zzzz")
    await root.getByText("No matches found").waitFor({ timeout: WAIT })
    await search.fill("")
    await root.getByText("No matches found").waitFor({ state: "detached" })
  }

  if (features.includes("selection")) {
    const boxes = root.locator("tbody [role=checkbox]")
    if (script) {
      // It leaves the box as it was.
      const box = await boxes.first().elementHandle()
      await page.evaluate(el => window.__a11y.checkPattern(el, "checkbox"), box)
    }
    if ((await boxes.first().getAttribute("aria-checked")) !== "true")
      await boxes.first().press("Space")
    await root.getByText(/1\s*row selected/).waitFor({ timeout: WAIT })
    if (features.includes("export")) {
      const file = page.waitForEvent("download", { timeout: WAIT })
      await root.getByRole("button", { name: "Export Selected" }).click()
      const csv = await readFile(await (await file).path(), "utf8")
      assert.equal(csv.split("\n").length, 2, "the heading and one row")
    }
    await root.getByRole("button", { name: "Delete Selected" }).click()
    await root.getByText(/row selected/).waitFor({ state: "detached" })
  }

  if (features.includes("facet")) {
    const reset = root.getByRole("button", { name: /^reset/i })
    // The sort above can be reset too.
    if (await reset.count()) await reset.click()
    const total = await root.getByText(/ of \d+ items/).innerText()
    await root.getByRole("button", { name: "Category" }).first().click()
    await page.getByRole("option").first().click()
    await page.keyboard.press("Escape")
    await root.getByText(total).waitFor({ state: "detached", timeout: WAIT })
    await reset.click()
    await root.getByText(total).waitFor({ timeout: WAIT })
    await reset.waitFor({ state: "detached", timeout: WAIT })
  }

  if (features.includes("aside")) {
    const filters = root.getByRole("complementary", { name: "Filters" })
    const customer = root.getByRole("complementary", { name: "Customer" })
    const open = root.getByRole("button", { name: "Filters" })
    await open.press("Enter")
    assert.equal(await open.getAttribute("aria-expanded"), "true")
    await filters.getByText("TechCo", { exact: true }).click()
    await root.getByText("John Doe").waitFor({ state: "detached" })
    assert.equal(await rows.count(), 1)
    // The other panel takes its place.
    await rows.first().getByText("Jane Smith").click()
    await customer.getByText("jane@techco.com").waitFor({ timeout: WAIT })
    assert.equal(await filters.count(), 0)
    await customer.getByRole("button", { name: "Close" }).press("Enter")
    await customer.waitFor({ state: "detached", timeout: WAIT })
    await root.getByRole("button", { name: /^View Jane/ }).press("Enter")
    await customer.waitFor({ timeout: WAIT })
    // Open for the check of the page's width.
  }
}

async function visit(browser, url, path, viewport, script) {
  const context = await browser.newContext({ viewport })
  const page = await context.newPage()
  const errors = []
  page.on("pageerror", error => errors.push(error.message))
  page.on("console", message => {
    // Chromium's own, when a page asks for a GPU where there is none.
    if (message.text() === "No available adapters.") return
    if (["error", "warning"].includes(message.type()))
      errors.push(message.text().slice(0, 300))
  })
  page.on("request", request => {
    if (MODEL_HOSTS.test(new URL(request.url()).host))
      errors.push(`Asked for a model: ${request.url()}`)
  })
  if (path.includes("filter-prompt")) await page.addInitScript(fakeModel)
  try {
    const response = await page.goto(url + path, {
      waitUntil: "load",
      timeout: TIMEOUT,
    })
    // The search example loads its rows in the browser.
    if (!path.includes("search"))
      assert.match(await response.text(), /<td[^>]*data-slot="table-cell"/)
    await checkSidebar(page)
    const root = page.locator("[data-vue-preview]").first()
    await rowsOf(root).first().waitFor({ timeout: TIMEOUT })
    // Interactive: Vue has put a listener on something in the table, or there
    // is nothing to press.
    await root.scrollIntoViewIfNeeded()
    await page.waitForFunction(
      () => {
        const stage = document.querySelector(
          "[data-vue-preview] [data-code-preview-panel=preview]",
        )
        const buttons = [...stage.querySelectorAll("button")]
        return (
          !stage.querySelector("astro-island[ssr]") &&
          (!buttons.length ||
            buttons.some(button =>
              Object.getOwnPropertySymbols(button).some(
                key => key.description === "_vei",
              ),
            ))
        )
      },
      null,
      { timeout: 15_000 },
    )
    if (script) {
      await page.addScriptTag({ content: script })
      await page.addStyleTag({
        content:
          "*,*::before,*::after{animation:none!important;transition:none!important}",
      })
    }
    const stage = root.locator("[data-code-preview-panel=preview]")
    const popups = await exercisePopups(page, stage, script)
    const demo = await root.getAttribute("data-vue-preview")
    await exerciseFeatures(page, stage, FEATURES[demo], script)
    if (viewport === PHONE) await checkPhoneWidth(page)
    await page.waitForTimeout(300)
    assert.deepEqual(errors, [])
    return `${popups} popups`
  } finally {
    await context.close()
  }
}

/** A React page, with everything it loads. */
async function checkNoVue(browser, url) {
  const page = await browser.newPage()
  const files = []
  page.on("response", async response => {
    if (response.url().endsWith(".js"))
      files.push(response.text().then(text => [response.url(), text]))
  })
  await page.goto(`${url}/examples/basic-table`, { waitUntil: "networkidle" })
  const vue = (await Promise.all(files)).filter(([, text]) =>
    text.includes("__vueParentComponent"),
  )
  await page.close()
  assert.deepEqual(
    vue.map(([file]) => file),
    [],
  )
  return "no Vue code"
}

async function main() {
  const only = arg("only")
  const server = arg("url")
    ? { url: arg("url"), stop() {} }
    : await startPreview()
  let browser
  let failed = false
  try {
    browser = await chromium.launch()
    const script = await bundle()
    const run = async (name, test) => {
      try {
        console.log(`pass  ${name}  (${await test()})`)
      } catch (error) {
        failed = true
        console.error(`FAIL  ${name}: ${error.message}`)
      }
    }
    const jobs = [
      ["/examples/basic-table", () => checkNoVue(browser, server.url)],
      ...paths.flatMap(path => [
        [
          `${path} at ${DESKTOP.width}px`,
          () => visit(browser, server.url, path, DESKTOP, script),
        ],
        [
          `${path} at ${PHONE.width}px`,
          () => visit(browser, server.url, path, PHONE),
        ],
      ]),
    ].filter(([name]) => !only || name.includes(only))
    await Promise.all(
      Array.from({ length: 4 }, async () => {
        for (let job; (job = jobs.shift());) await run(...job)
      }),
    )
  } finally {
    await browser?.close()
    server.stop()
  }
  if (failed) process.exit(1)
}

main().catch(error => {
  console.error(error)
  process.exit(1)
})
