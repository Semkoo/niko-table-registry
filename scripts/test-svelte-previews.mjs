#!/usr/bin/env node
/**
 * The Svelte pages in a real browser: what test-vue-previews.mjs does for Vue,
 * with the same checks for popups and features. Opens every docs page with a
 * `<SveltePreview>` in the built site, at desktop and at phone width:
 *
 * - the server's HTML has the rows the page shows, and no more (not where the
 *   browser loads them);
 * - every popup opens by mouse and by keyboard, sits by its trigger, closes on
 *   Escape and gives focus back to its trigger;
 * - each feature in `FEATURES` does what it says;
 * - popups pass `checkPattern` (WAI-ARIA roles, names, keys);
 * - the React | Vue | Svelte switch leads to the right pages;
 * - the page does not scroll sideways and logs no error or warning;
 * - the filter prompt loads no AI code before someone asks for it.
 *
 * The demo of the home page also changes its rows, filters and tab, by mouse and
 * by keyboard. Every block gets the same by itself, see test-svelte-blocks.mjs.
 *
 * The header's controls lie apart at every width, and a tap opens the phone's
 * menu. And a page loads the code of its own framework only.
 *
 * Usage: pnpm build, then `node scripts/test-svelte-previews.mjs`, or with
 *   --url http://localhost:4321 [--only <text>]
 *     [--browser firefox|webkit]
 */
import assert from "node:assert/strict"
import { readdirSync } from "node:fs"
import { chromium, firefox, webkit } from "playwright"
import { expect } from "playwright/test"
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
  blocks,
  checkBlock,
  checkBlockPage,
  checkGallery,
} from "./test-svelte-blocks.mjs"
import {
  MODEL_HOSTS,
  checkShowcase,
  exerciseFeatures,
  exerciseFilters,
  exercisePopups,
  exerciseServer,
  fakeModel,
  rowsOf,
} from "./test-vue-previews.mjs"

const paths = [
  "/svelte",
  ...readdirSync("src/content/docs/svelte/examples")
    .filter(file => file !== "index.mdx")
    .map(file => `/svelte/examples/${file.replace(".mdx", "")}`),
]

/** What each demo has, in the words of test-vue-previews.mjs. */
const FEATURES = {
  "table-showcase": [
    "paging",
    "sort",
    "search",
    "slider",
    "sort-menu",
    "filter-menu",
  ],
  simple: [],
  basic: ["paging", "sort"],
  search: ["paging", "sort", "search"],
  "row-selection": ["paging", "sort", "search", "selection", "export"],
  faceted: ["paging", "sort", "search", "facet", "reset", "slider", "date"],
  advanced: ["paging", "sort", "search", "slider", "sort-menu", "filter-menu"],
  "advanced-inline": ["paging", "sort", "search", "slider", "inline"],
  "filter-prompt": [
    "prompt",
    "paging",
    "sort",
    "search",
    "slider",
    "sort-menu",
    "filter-menu",
  ],
  aside: ["paging", "sort", "search", "aside"],
  "row-expansion": ["sort", "search", "expand"],
  "tree-table": ["sort", "search", "tree", "reset"],
  grouping: ["search", "group"],
  "row-context-menu": ["row-menu"],
  "inline-edit": ["sort", "search", "edit"],
  "infinite-scroll-table": ["search", "load-more", "expand", "product"],
  "infinite-scroll-virtualized-table": ["search", "expand", "near-end"],
  "virtualization-table": ["paging", "sort", "search", "expand", "virtual"],
  "column-pinning": ["search", "pin"],
  "column-resize": ["search", "resize"],
  "server-side-table": [
    "paging",
    "sort",
    "search",
    "slider",
    "sort-menu",
    "filter-menu",
    "reset",
  ],
  "advanced-url-table": [
    "paging",
    "sort",
    "search",
    "slider",
    "sort-menu",
    "filter-menu",
    "reset",
    "mode",
    "url",
  ],
  "server-side-url-table": [
    "paging",
    "sort",
    "search",
    "slider",
    "sort-menu",
    "filter-menu",
    "reset",
    "url",
    "error",
  ],
  "drizzle-orm": [
    "paging",
    "sort",
    "search",
    "slider",
    "sort-menu",
    "filter-menu",
    "reset",
    "server-facet",
    "sql",
  ],
  "drizzle-orm-url": [
    "paging",
    "sort",
    "search",
    "slider",
    "sort-menu",
    "filter-menu",
    "reset",
    "server-facet",
    "sql",
    "url",
  ],
  "grid-basic": ["grid"],
  "grid-cell-types": ["grid-cells"],
  "grid-all-features": ["grid-all"],
  "grid-dynamic-columns": ["grid-columns", "grid-columns-drag"],
  "grid-save": ["grid-save"],
  "grid-server-side-state": ["grid-server"],
  "grid-validation": ["grid-validation"],
  "row-dnd": ["row-drag"],
  "column-dnd": ["search", "column-drag"],
}

/** Pages that load their rows in the browser: the server sends a skeleton. */
const LOADS_ROWS = new Set([
  "/svelte",
  "/svelte/examples/search-table",
  "/svelte/examples/infinite-scroll-table",
  "/svelte/examples/infinite-scroll-virtualized-table",
  "/svelte/examples/server-side-table",
  "/svelte/examples/server-side-url-table",
  "/svelte/examples/drizzle-orm",
  "/svelte/examples/drizzle-orm-url",
  "/svelte/examples/server-side-grid",
])

/** Words that only this framework's table, or its runtime, has in its code. */
const MARKS = {
  react: "useDataTableActiveCellSetter must be used",
  vue: "__vue_app__",
  svelte: "svelte.dev/e/",
  "svelte/server": "svelte.dev/e/html_deprecated",
}

/**
 * What browsers say by themselves: the page draws only the rows in view
 * (Firefox); rows are measured a frame later, or the page took a few seconds to
 * load (WebKit); there is no graphics card. The Vue pages have the same.
 */
const BROWSER_NOTICE =
  /^No available adapters\.$|WebGPU is disabled|scroll-linked positioning effect|ResizeObserver loop completed|was preloaded using link preload/

/** Watches for errors and warnings, but for the browsers' own. */
function watch(page) {
  const errors = []
  page.on("pageerror", error => {
    if (!BROWSER_NOTICE.test(error.message)) errors.push(error.message)
  })
  page.on("console", message => {
    if (BROWSER_NOTICE.test(message.text())) return
    if (["error", "warning"].includes(message.type()))
      errors.push(message.text().slice(0, 300))
  })
  return errors
}

/** Each link of the switch leads to a page that leads back. */
async function checkSwitch(page, url, path) {
  const nav = page.locator("nav.framework-switch").filter({ visible: true })
  assert.equal(await nav.count(), 1, "one switch")
  assert.deepEqual(
    await nav.getByRole("link").allInnerTexts(),
    ["React", "Vue", "Svelte"],
    "the switch",
  )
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
    // To the middle both ways: Playwright scrolls to a button that a pinned
    // column lies over.
    await trigger.evaluate(el =>
      el.scrollIntoView({ block: "center", inline: "center" }),
    )
    const before = await page.evaluate(() => scrollY)
    await trigger.click()
    await page.waitForTimeout(100)
    assert.equal(await page.evaluate(() => scrollY), before, "the page jumped")
    await page.keyboard.press("Escape")
    await page.waitForTimeout(200)
  }
}

const rowsIn = html => html.match(/data-row-id=/g)?.length ?? 0

/**
 * Moves through the pages by keyboard alone. The control in use keeps the focus,
 * also while a server is at work and on the first and last page.
 */
async function checkPagingKeys(page, stage, isServer) {
  const bar = stage.getByRole("navigation", { name: "Table pagination" })
  const next = bar.getByRole("button", { name: /next page/ })
  const previous = bar.getByRole("button", { name: /previous page/ })
  const input = bar.getByRole("spinbutton")
  const isOff = "aria-disabled"
  const last = Number(await input.getAttribute("max"))
  if (last < 3) return
  const isAt = async (control, number) => {
    await expect(input).toHaveValue(String(number))
    // Only a page on its way turns the field off.
    await expect(input).not.toHaveAttribute(isOff)
    await expect(control).toBeFocused()
  }
  const goTo = async number => {
    await input.focus()
    await page.keyboard.press("ControlOrMeta+a")
    await page.keyboard.type(String(number))
    await page.keyboard.press("Enter")
    await isAt(input, number)
  }

  await goTo(1)
  await next.focus()
  await page.keyboard.press("Enter")
  await expect(next).toBeFocused()
  if (isServer) {
    await expect(next).toHaveAttribute(isOff, "true")
    // The first page is still being asked for: this one asks nothing.
    await page.keyboard.press("Enter")
  }
  await isAt(next, 2)
  await goTo(last - 1)
  await next.focus()
  await page.keyboard.press("Enter")
  await isAt(next, last)
  await expect(next).toHaveAttribute(isOff, "true")
  await goTo(2)
  await previous.focus()
  await page.keyboard.press("Enter")
  await isAt(previous, 1)
  await expect(previous).toHaveAttribute(isOff, "true")
  await page.keyboard.press("Tab")
}

async function visit(browser, url, path, viewport, script) {
  const context = await browser.newContext({ viewport })
  const page = await context.newPage()
  const errors = watch(page)
  if (path.includes("filter-prompt")) await page.addInitScript(fakeModel)
  try {
    const response = await page.goto(url + path, {
      waitUntil: "load",
      timeout: TIMEOUT,
    })
    const html = await response.text()
    await checkSidebar(page)
    const root = page.locator("[data-svelte-preview]").first()
    await root.locator("[data-svelte-demo][data-ready]").waitFor()
    if (LOADS_ROWS.has(path)) {
      assert.equal(
        rowsIn(html.split("data-svelte-preview=")[1]),
        0,
        "no rows in the HTML of a page that loads them",
      )
      await rowsOf(root).first().waitFor()
    }
    // Of every preview on the page.
    else
      for (const [i, preview] of (
        await page.locator("[data-svelte-preview]").all()
      ).entries()) {
        const demo = await preview.getAttribute("data-svelte-preview")
        const sent = rowsIn(html.split("data-svelte-preview=")[i + 1])
        // The first of very many: how many are in view, only the browser knows.
        if (/virtuali|grid-all-features/.test(demo))
          assert.ok(sent > 5 && sent < 60, `${sent} rows in the HTML`)
        else
          assert.equal(
            await rowsOf(preview).count(),
            sent,
            "rows, and in the HTML",
          )
      }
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
    if (FEATURES[demo].includes("paging"))
      await checkPagingKeys(
        page,
        stage,
        /server-side|drizzle|^\/svelte$/.test(path),
      )
    await exerciseFeatures(page, stage, FEATURES[demo], script)
    if (FEATURES[demo].includes("reset"))
      await stage.getByRole("button", { name: "Reset All State" }).click()
    await exerciseFilters(page, stage, FEATURES[demo])
    await exerciseServer(page, stage, FEATURES[demo])
    if (viewport === PHONE) await checkPhoneWidth(page)
    await page.waitForTimeout(300)
    assert.deepEqual(errors, [])
    return `${popups} popups`
  } finally {
    await context.close()
  }
}

async function visitBlock(browser, viewport, check) {
  const context = await browser.newContext({ viewport })
  const page = await context.newPage()
  const errors = watch(page)
  try {
    const result = await check(page)
    await page.waitForTimeout(300)
    assert.deepEqual(errors, [])
    return result
  } finally {
    await context.close()
  }
}

/**
 * Problems with the header's controls at the page's width: one is out of view,
 * cut off, over another, or something lies over its middle.
 */
const headerProblems = page =>
  page.evaluate(() => {
    const all = [...document.querySelectorAll("header :is(a, button)")]
      .filter(el => el.checkVisibility({ visibilityProperty: true }))
      .map(el => {
        const name = el.getAttribute("aria-label") ?? el.textContent.trim()
        return { el, name, box: el.getBoundingClientRect() }
      })
      .filter(({ box }) => box.width)
    return all.flatMap(({ el, name, box }, i) => {
      const { left, right, top, bottom } = box
      const hit = document.elementFromPoint(
        (left + right) / 2,
        (top + bottom) / 2,
      )
      return [
        left < 0 || right > document.documentElement.clientWidth
          ? [`"${name}" is out of view`]
          : [],
        el.closest(".title-wrapper")?.getBoundingClientRect().right <
        right - 0.5
          ? [`"${name}" is cut off`]
          : [],
        el.contains(hit) ? [] : [`the middle of "${name}" is covered`],
        all
          .slice(i + 1)
          .filter(
            ({ box: b }) =>
              Math.min(right, b.right) - Math.max(left, b.left) > 0.5 &&
              Math.min(bottom, b.bottom) - Math.max(top, b.top) > 0.5,
          )
          .map(other => `"${name}" and "${other.name}" overlap`),
      ].flat()
    })
  })

/** The header at every width, and the phone's menu button by touch. */
async function checkHeader(browser, url, path) {
  const context = await browser.newContext({ hasTouch: true, viewport: PHONE })
  const page = await context.newPage()
  try {
    await page.goto(url + path, { waitUntil: "load", timeout: TIMEOUT })
    // A build that could not ask GitHub has no star count. Take a long one.
    await page.evaluate(() => {
      for (const link of document.querySelectorAll("header .github-link")) {
        const icon = link.querySelector("svg")
        const count = link.querySelector(".count") ?? icon.cloneNode()
        if (count.matches(".count")) count.lastChild.textContent = "1.2k"
        else {
          const text = document.createElement("span")
          for (const { name } of link.attributes)
            if (name.startsWith("data-astro")) text.setAttribute(name, "")
          text.className = "count"
          text.append(icon.cloneNode(true), "1.2k")
          link.append(text)
        }
      }
    })
    const problems = []
    const at = async width => {
      await page.setViewportSize({ width, height: 800 })
      for (const problem of await headerProblems(page))
        problems.push(`${width}px: ${problem}`)
    }
    for (let width = 320; width <= 1400; width += 8) await at(width)
    const menu = page.locator("header black-menu-button button")
    for (const width of [320, 353, 360, 375, 390]) {
      await at(width)
      const { x, y, ...box } = await menu.boundingBox()
      await page.touchscreen.tap(x + box.width / 2, y + box.height / 2)
      if ((await menu.getAttribute("aria-expanded")) !== "true")
        problems.push(`${width}px: a tap does not open the menu`)
      else {
        await page.locator(".mobile-nav-content").waitFor()
        await menu.press("Enter")
      }
      // A tap that missed went to another page.
      if (page.url() !== url + path) break
    }
    assert.deepEqual(problems, [])
    return "every width"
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

/** A page with nothing new to try: it fits a phone, and logs nothing. */
async function checkTextPage(browser, url, path) {
  const page = await browser.newPage({ viewport: PHONE })
  const errors = watch(page)
  try {
    await page.goto(url + path, { waitUntil: "load", timeout: TIMEOUT })
    await checkPhoneWidth(page)
    assert.deepEqual(errors, [])
    return "fits"
  } finally {
    await page.close()
  }
}

/** The browser's own AI and WebGPU, which some of these browsers have. */
function takeAiAway() {
  delete window.LanguageModel
  Object.defineProperty(Navigator.prototype, "gpu", {
    configurable: true,
    get: () => undefined,
  })
}

/** Enough of WebGPU to be offered a model. */
function fakeGpu() {
  const adapter = {
    features: { has: () => true },
    limits: { maxBufferSize: 2 ** 32, maxStorageBufferBindingSize: 2 ** 32 },
  }
  Object.defineProperty(Navigator.prototype, "gpu", {
    configurable: true,
    get: () => ({ requestAdapter: async () => adapter }),
  })
}

/**
 * The model that runs in the browser: not a byte of it, no worker and no file
 * of its own before the button is pressed. A failed download says so, and can
 * be tried again. Its hosts are never asked here.
 */
async function checkOptIn(browser, url, path) {
  const page = await browser.newPage({ viewport: PHONE })
  const files = []
  const workers = []
  const asked = []
  page.on("worker", worker => workers.push(worker.url()))
  page.on("response", async response => {
    if (/\.m?js$/.test(new URL(response.url()).pathname))
      files.push(response.text().catch(() => ""))
  })
  await page.context().route(
    to => MODEL_HOSTS.test(to.host),
    route => {
      asked.push(route.request().url())
      return route.abort()
    },
  )
  // A name of the package's own files, so in its code and in no other.
  const hasPackage = async () =>
    (await Promise.all(files)).some(code =>
      code.includes("binary-mlc-llm-libs"),
    )
  try {
    await page.addInitScript(takeAiAway)
    await page.goto(url + path, { waitUntil: "load", timeout: TIMEOUT })
    const root = page.locator("[data-svelte-preview]").first()
    await root.scrollIntoViewIfNeeded()
    await root.getByText("this browser or device cannot run one").waitFor()
    assert.equal(
      await root.getByRole("textbox", { name: /filters/ }).count(),
      0,
    )

    await page.addInitScript(fakeGpu)
    await page.reload({ waitUntil: "load" })
    await root.scrollIntoViewIfNeeded()
    const button = root.getByRole("button", { name: "Download the model" })
    await button.waitFor()
    await page.waitForLoadState("networkidle")
    assert.deepEqual([workers, asked], [[], []], "before the button")
    assert.equal(await hasPackage(), false, "the package before the button")

    await button.press("Enter")
    await root.getByRole("alert").waitFor({ timeout: TIMEOUT })
    assert.match(await root.getByRole("alert").innerText(), /did not start: ./)
    assert.equal(await hasPackage(), true, "the package after the button")
    assert.equal(workers.length, 1, "one worker")
    await button.waitFor()
    assert.ok(await button.evaluate(el => el === document.activeElement))
    await checkPhoneWidth(page)
    return `${asked.length} blocked requests`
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
      ...[
        ["react", "/"],
        ["vue", "/vue"],
        ["svelte", "/svelte"],
        ["react", "/examples/basic-table"],
        ["vue", "/vue/examples/basic-table"],
        ["svelte", "/svelte/examples/basic-table"],
      ].map(([own, path]) => [
        `code of ${path}`,
        () => checkCode(browser, server.url, path, own),
      ]),
      ...[DESKTOP, PHONE].flatMap(viewport =>
        [false, true].map(byKeyboard => [
          `/svelte home demo at ${viewport.width}px${byKeyboard ? " by keyboard" : ""}`,
          () =>
            checkShowcase(browser, server.url, viewport, {
              path: "/svelte",
              byKeyboard,
              isReady: page =>
                page
                  .locator("[data-svelte-demo][data-ready]")
                  .waitFor({ timeout: TIMEOUT }),
            }),
        ]),
      ),
      ...["/getting-started/installation", "/vue", "/svelte"].map(path => [
        `header of ${path}`,
        () => checkHeader(browser, server.url, path),
      ]),
      ...[
        "/svelte/getting-started/installation",
        "/svelte/data-grid/introduction",
        "/svelte/data-grid/api",
        "/svelte/data-grid/overview/components",
        "/svelte/data-grid/overview/functions",
      ].map(path => [
        `${path} at 390px`,
        () => checkTextPage(browser, server.url, path),
      ]),
      [
        "opt-in of /svelte/examples/filter-prompt-table",
        () =>
          checkOptIn(
            browser,
            server.url,
            "/svelte/examples/filter-prompt-table",
          ),
      ],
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
      [
        "/svelte/blocks at 390px",
        () =>
          visitBlock(browser, PHONE, page => checkGallery(page, server.url)),
      ],
      ...blocks.map(name => [
        `/svelte/blocks/${name}`,
        () =>
          visitBlock(browser, PHONE, page =>
            checkBlockPage(page, server.url, name),
          ),
      ]),
      ...[DESKTOP, PHONE].flatMap(viewport =>
        blocks.map(name => [
          `/view/svelte/${name} at ${viewport.width}px`,
          () =>
            visitBlock(browser, viewport, page =>
              checkBlock(
                page,
                server.url,
                name,
                viewport,
                viewport === DESKTOP && script,
              ),
            ),
        ]),
      ),
    ].filter(([name]) => !only || name.includes(only))
    if (!jobs.length) throw new Error(`No check has "${only}" in its name`)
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
