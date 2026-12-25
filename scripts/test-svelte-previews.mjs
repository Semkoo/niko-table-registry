#!/usr/bin/env node
/**
 * The Svelte pages in a real browser: what test-vue-previews.mjs does for Vue,
 * with the same checks for popups and features. Opens every docs page with a
 * `<SveltePreview>` in the built site, at desktop and at phone width:
 *
 * - the server's HTML has the rows the page shows, and no more;
 * - every popup opens by mouse and by keyboard, sits by its trigger, closes on
 *   Escape and gives focus back to its trigger;
 * - each feature in `FEATURES` does what it says;
 * - popups pass `checkPattern` (WAI-ARIA roles, names, keys);
 * - the React | Vue | Svelte switch fits and leads to the right pages;
 * - the page does not scroll sideways and logs no error or warning.
 *
 * And a page loads the code of its own framework only.
 *
 * Usage: pnpm build, then `node scripts/test-svelte-previews.mjs`, or with
 *   --url http://localhost:4321 [--only <text>]
 *     [--browser firefox|webkit]
 */
import assert from "node:assert/strict"
import { readdirSync } from "node:fs"
import { chromium, firefox, webkit } from "playwright"
import { bundle } from "./test-a11y.mjs"
import {
  DESKTOP,
  PHONE,
  TIMEOUT,
  arg,
  checkPhoneWidth,
  checkSidebar,
  startPreview,
} from "./test-previews.mjs"
import {
  exerciseFeatures,
  exercisePopups,
  rowsOf,
} from "./test-vue-previews.mjs"

const paths = [
  "/svelte",
  ...readdirSync("src/content/docs/svelte/examples").map(
    file => `/svelte/examples/${file.replace(".mdx", "")}`,
  ),
]

/** What each demo has, in the words of test-vue-previews.mjs. */
const FEATURES = {
  simple: [],
  basic: ["paging", "sort"],
  search: ["paging", "sort", "search"],
  "row-selection": ["paging", "sort", "search", "selection", "export"],
  faceted: ["paging", "sort", "search", "facet"],
  aside: ["paging", "sort", "search", "aside"],
}

/** Pages that load their rows in the browser: the server sends a skeleton. */
const LOADS_ROWS = new Set(["/svelte/examples/search-table"])

/** Words that only this framework's table, or its runtime, has in its code. */
const MARKS = {
  react: "useDataTableActiveCellSetter must be used",
  vue: "__vue_app__",
  svelte: "svelte.dev/e/",
  "svelte/server": "svelte.dev/e/html_deprecated",
}

/** Watches for errors and warnings, but for the browsers' own. */
function watch(page) {
  const errors = []
  page.on("pageerror", error => errors.push(error.message))
  page.on("console", message => {
    // WebKit's, for a page that takes a few seconds to load.
    if (/was preloaded using link preload/.test(message.text())) return
    if (["error", "warning"].includes(message.type()))
      errors.push(message.text().slice(0, 300))
  })
  return errors
}

/** Each link of the switch is in view, and leads to a page that leads back. */
async function checkSwitch(page, url, path) {
  const right = await page
    .locator("header button")
    .filter({ visible: true })
    .evaluateAll(all =>
      Math.max(...all.map(el => el.getBoundingClientRect().right)),
    )
  assert.ok(right <= page.viewportSize().width, "a header button is cut off")
  const nav = page.locator("nav.framework-switch").filter({ visible: true })
  assert.equal(await nav.count(), 1, "one switch")
  assert.deepEqual(
    await nav.getByRole("link").allInnerTexts(),
    ["React", "Vue", "Svelte"],
    "the switch",
  )
  const covered = await nav.getByRole("link").evaluateAll(links =>
    links
      .filter(link => {
        const { left, right, top, bottom } = link.getBoundingClientRect()
        const points = [left + 2, right - 2].map(x =>
          document.elementFromPoint(x, (top + bottom) / 2),
        )
        return left < 0 || right > innerWidth || points.some(el => el !== link)
      })
      .map(link => link.textContent),
  )
  assert.deepEqual(covered, [], "covered or cut off in the switch")
  for (const name of ["React", "Vue"]) {
    const link = nav.getByRole("link", { name })
    const to = await link.getAttribute("href")
    await link.click()
    await page.waitForURL(url + to, { timeout: TIMEOUT })
    assert.equal(await nav.locator("[aria-current]").innerText(), name)
    await nav.getByRole("link", { name: "Svelte" }).click()
    await page.waitForURL(url + path, { timeout: TIMEOUT })
    assert.equal(await nav.locator("[aria-current]").innerText(), "Svelte")
  }
}

/** Opening a list does not scroll the page: it did, to the top. */
async function checkNoJump(page, stage) {
  for (const trigger of await stage
    .locator("button[aria-haspopup], button[role=combobox]")
    .all()) {
    await trigger.evaluate(el => el.scrollIntoView({ block: "center" }))
    const before = await page.evaluate(() => scrollY)
    await trigger.click()
    await page.waitForTimeout(100)
    assert.equal(await page.evaluate(() => scrollY), before, "the page jumped")
    await page.keyboard.press("Escape")
    await page.waitForTimeout(200)
  }
}

async function visit(browser, url, path, viewport, script) {
  const context = await browser.newContext({ viewport })
  const page = await context.newPage()
  const errors = watch(page)
  try {
    const response = await page.goto(url + path, {
      waitUntil: "load",
      timeout: TIMEOUT,
    })
    const inHtml = (await response.text()).match(/data-row-id=/g)?.length ?? 0
    await checkSidebar(page)
    const root = page.locator("[data-svelte-preview]").first()
    await root.locator("[data-svelte-demo][data-ready]").waitFor()
    if (LOADS_ROWS.has(path)) {
      assert.equal(inHtml, 0, "no rows in the HTML of a page that loads them")
      await rowsOf(root).first().waitFor()
    } else
      assert.equal(await rowsOf(root).count(), inHtml, "rows, and in the HTML")
    await root.scrollIntoViewIfNeeded()
    if (script) {
      await page.addScriptTag({ content: script })
      await page.addStyleTag({
        content:
          "*,*::before,*::after{animation:none!important;transition:none!important}",
      })
    }
    const stage = root.locator("[data-code-preview-panel=preview]")
    const popups = await exercisePopups(page, stage, script)
    await checkNoJump(page, stage)
    const demo = await root.getAttribute("data-svelte-preview")
    assert.ok(FEATURES[demo], `say what "${demo}" has in FEATURES`)
    await exerciseFeatures(page, stage, FEATURES[demo], script)
    if (viewport === PHONE) await checkPhoneWidth(page)
    await page.waitForTimeout(300)
    assert.deepEqual(errors, [])
    return `${popups} popups`
  } finally {
    await context.close()
  }
}

async function visitSwitch(browser, url, path, viewport) {
  const page = await browser.newPage({ viewport })
  try {
    await page.goto(url + path, { timeout: TIMEOUT })
    await checkSwitch(page, url, path)
    return "all links"
  } finally {
    await page.close()
  }
}

/** Which frameworks' code a page loads. */
async function checkCode(browser, url, path, own) {
  const page = await browser.newPage()
  const files = []
  page.on("response", async response => {
    if (response.ok() && response.url().endsWith(".js"))
      files.push(response.text())
  })
  try {
    await page.goto(url + path, { waitUntil: "networkidle" })
    const code = (await Promise.all(files)).join("\n")
    const found = Object.keys(MARKS).filter(name => code.includes(MARKS[name]))
    assert.deepEqual(found, [own], "the frameworks it loads")
    return `${own} only`
  } finally {
    await page.close()
  }
}

async function main() {
  const only = arg("only")
  const server = arg("url")
    ? { url: arg("url"), stop() {} }
    : await startPreview()
  let browser
  let failed = false
  try {
    browser = await { chromium, firefox, webkit }[
      arg("browser") ?? "chromium"
    ].launch()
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
      ...Object.entries({
        react: "/examples/basic-table",
        vue: "/vue/examples/basic-table",
        svelte: "/svelte/examples/basic-table",
      }).map(([own, path]) => [
        `code of ${path}`,
        () => checkCode(browser, server.url, path, own),
      ]),
      // The widths where the header is the most crowded.
      ...[320, 800].map(width => [
        `switch on /svelte at ${width}px`,
        () =>
          visitSwitch(browser, server.url, "/svelte", { width, height: 800 }),
      ]),
      ...[DESKTOP, PHONE].flatMap(viewport =>
        paths.flatMap(path => [
          [
            `${path} at ${viewport.width}px`,
            () =>
              visit(
                browser,
                server.url,
                path,
                viewport,
                viewport === DESKTOP && script,
              ),
          ],
          [
            `switch on ${path} at ${viewport.width}px`,
            () => visitSwitch(browser, server.url, path, viewport),
          ],
        ]),
      ),
    ].filter(([name]) => !only || name.includes(only))
    if (!jobs.length) console.log(`No check has "${only}" in its name yet.`)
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
