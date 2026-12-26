#!/usr/bin/env node
/**
 * What test-scaled-scroll.mjs checks for React, for Svelte: a table of
 * 1,000,000 rows in Chromium, Firefox and WebKit, with fixed and with measured
 * rows. The docs have no Svelte page that long, so this builds
 * `registry-svelte/million` into a temporary folder.
 *
 * - the box is no taller than a browser allows, and holds few rows;
 * - a jump of the scrollbar to the middle and to the end shows a gapless run
 *   of rows (at the end up to row 1,000,000);
 * - the header is still in view there;
 * - End and Home on the keyboard reach the last and the first row, also when the
 *   rows are taller than thought;
 * - PageDown goes on when the button with the focus is out of view, also in a
 *   list of 1,000 rows;
 * - `scrollRowIntoView` reaches any row, from anywhere;
 * - the last row can be selected, right-clicked and opened;
 * - wheel steps move the rows as far as they say, slow and fast, also up past rows
 *   that turn out taller;
 * - a page that scrolls to the top and changes the rows in one go stays there.
 *
 * Not a timing test. Usage: pnpm test:scaled-scroll:svelte
 *   [--browsers chromium,firefox,webkit]
 */
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { svelte } from "@sveltejs/vite-plugin-svelte"
import tailwindcss from "@tailwindcss/vite"
import * as playwright from "playwright"
import { expect } from "playwright/test"
import { build, preview } from "vite"
import { svelteAliases } from "../registry-svelte/aliases.ts"
import { onScroller, visibleRows, wheelCheck } from "./test-scaled-scroll.mjs"

const ROWS = 1_000_000
const at = process.argv.indexOf("--browsers")
const names = (
  at === -1 ? "chromium,firefox,webkit" : process.argv[at + 1]
).split(",")

/** The button with the focus leaves the view, and the keys still scroll. */
async function checkFocus(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.goto(url)
  const button = page.getByRole("button", { name: "Select row 3", exact: true })
  await button.focus()
  const box = page.locator("[data-slot=table-container]")
  let last = 0
  for (let i = 1; i <= 15; i++) {
    await page.keyboard.press("PageDown")
    await page.waitForTimeout(200)
    const top = await box.evaluate(el => el.scrollTop)
    const isFocused = await page.evaluate(
      () => document.activeElement?.ariaLabel === "Select row 3",
    )
    if (!isFocused || top <= last)
      return [
        `PageDown ${i}: at ${top}px, focus ${isFocused ? "kept" : "lost"}`,
      ]
    last = top
  }
  await page.close()
  return []
}

const activeLabel = page =>
  page.evaluate(() => document.activeElement?.ariaLabel ?? "nothing")

/** Tab goes on from the button with the focus, also when its row is far away. */
async function checkTab(browser, name, url) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.goto(url)
  const failures = []
  const box = page.locator("[data-slot=table-container]")
  await page.getByRole("button", { name: "Select row 3", exact: true }).focus()
  // Safari goes to buttons with Option.
  const tab = name === "webkit" ? "Alt+Tab" : "Tab"
  for (const [keys, label] of [
    [tab, "Open row 3"],
    [`Shift+${tab}`, "Select row 3"],
  ]) {
    await box.evaluate(el => (el.scrollTop = 3000))
    await page.waitForTimeout(300)
    await page.keyboard.press(keys)
    await page.waitForTimeout(300)
    const now = await activeLabel(page)
    if (now !== label) failures.push(`${keys}: at ${now}, not at ${label}`)
  }
  await page.close()
  return failures
}

/** With all rows in view, End scrolls the page, as it does without a table. */
async function checkFew(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.goto(url)
  const failures = []
  const button = page.getByRole("button", { name: "Select row 2", exact: true })
  const box = page.locator("[data-slot=table-container]")
  for (const [what, target] of Object.entries({ button, box })) {
    await target.focus()
    for (const [key, isThere] of [
      ["End", top => top > 500],
      ["Home", top => top === 0],
    ]) {
      await page.keyboard.press(key)
      await expect
        .poll(async () => isThere(await page.evaluate(() => scrollY)), {
          timeout: 3000,
        })
        .toBe(true)
        .catch(() => failures.push(`${key} from the ${what}: the page stays`))
    }
  }
  await page.close()
  return failures
}

/** To the top with other rows, before the browser says that it scrolled. */
async function checkTop(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.goto(url)
  await page.locator("tr[data-row-id]").first().waitFor()
  const failures = []
  const box = page.locator("[data-slot=table-container]")
  for (const isOn of [true, false, true, false]) {
    await box.evaluate(el => (el.scrollTop = 9000))
    await page.waitForTimeout(400)
    await box.evaluate((el, isOn) => {
      el.scrollTop = 0
      window.filter(isOn)
    }, isOn)
    await page.waitForTimeout(400)
    const top = await box.evaluate(el => el.scrollTop)
    if (top)
      failures.push(`the top, filter ${isOn ? "on" : "off"}: at ${top}px`)
  }
  await page.close()
  return failures
}

/** Rows above get their real height on the way up: those in view stay. */
async function checkUp(browser, name, url, from) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.goto(url)
  await page.locator("tr[data-row-id]").first().waitFor()
  const failures = []
  // WebKit on Linux animates a wheel step, and a row that turns out taller cuts
  // its last pixels off. Without the correction, rows move some 95px too far.
  const slack = name === "webkit" && process.platform === "linux" ? 25 : 3
  const box = page.locator("[data-slot=table-container]")
  const places = () =>
    box.evaluate(el =>
      Object.fromEntries(
        [...el.querySelectorAll("tr[data-row-id]")].map(row => [
          row.dataset.rowId,
          row.getBoundingClientRect().top,
        ]),
      ),
    )
  await box.evaluate((el, from) => (el.scrollTop = from), from)
  await box.hover()
  await page.waitForTimeout(500)
  for (let i = 1; i <= 15; i++) {
    const before = await places()
    await page.mouse.wheel(0, -200)
    await page.waitForTimeout(400)
    const after = await places()
    const id = Object.keys(before).find(
      id => id in after && before[id] > 200 && before[id] < 500,
    )
    const moved = after[id] - before[id]
    if (!(Math.abs(moved - 200) <= slack))
      failures.push(`wheel up ${i}: row ${id} moved ${moved}px, not 200px`)
  }
  await page.close()
  return failures
}

async function check(browser, url) {
  const failures = []
  const errors = []
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  page.on("pageerror", ({ message }) => {
    // WebKit's, for rows that are measured a frame later.
    if (!message.includes("ResizeObserver loop")) errors.push(message)
  })
  await page.goto(url)
  await page
    .getByRole("button", { name: "Select row 1", exact: true })
    .waitFor()

  /** The rows on screen are the right ones, with none left out. */
  const shows = async (what, isRight) => {
    let rows = []
    const isDone = async () => {
      rows = await visibleRows(page)
      const isGapless = rows.every((row, i) => !i || row === rows[i - 1] + 1)
      return rows.length > 5 && isGapless && isRight(rows)
    }
    await expect
      .poll(isDone, { timeout: 5000 })
      .toBe(true)
      .catch(() =>
        failures.push(
          `${what}: rows ${rows[0]} to ${rows.at(-1)} (${rows.length})`,
        ),
      )
  }
  const isFirst = rows => rows[0] === 1
  const isLast = rows => rows.at(-1) === ROWS

  const { height, drawn } = await onScroller(page, scroller => ({
    height: scroller.scrollHeight,
    drawn: scroller.querySelectorAll("tr").length,
  }))
  if (height > 9_000_000 || drawn > 60)
    failures.push(`${height}px tall, with ${drawn} rows in it`)

  const jump = part =>
    onScroller(
      page,
      (scroller, part) => {
        scroller.scrollTop =
          (scroller.scrollHeight - scroller.clientHeight) * part
      },
      part,
    )
  await jump(0.5)
  await shows(
    "scrollbar to the middle",
    rows => Math.abs(rows[0] - ROWS / 2) < 100,
  )
  // Twice: the rows it finds there may be taller than it thought.
  await jump(1)
  await page.waitForTimeout(300)
  await jump(1)
  await shows("scrollbar to the end", isLast)
  const below = await onScroller(
    page,
    scroller =>
      scroller.querySelector("thead").getBoundingClientRect().top -
      scroller.getBoundingClientRect().top,
  )
  if (Math.abs(below) > 2)
    failures.push(`the header is ${below}px off its place`)

  await onScroller(page, scroller => scroller.focus())
  await page.keyboard.press("Home")
  await shows("Home", isFirst)
  await page.keyboard.press("End")
  await shows("End", isLast)

  for (const row of [400_000, 1, 400_000, ROWS]) {
    await page
      .getByRole("button", { name: `Go to ${row}`, exact: true })
      .click()
    await shows(`go to ${row}`, rows => rows.includes(row))
    const button = page.getByRole("button", {
      name: `Select row ${row}`,
      exact: true,
    })
    await expect(button)
      .toBeInViewport({ ratio: 0.95, timeout: 5000 })
      .catch(() => failures.push(`go to ${row}: not all of the row is in view`))
  }

  try {
    const timeout = 5000
    const last = page.getByRole("button", { name: `Select row ${ROWS}` })
    await last.click({ timeout })
    await expect(last).toHaveAttribute("aria-pressed", "true")
    await last.click({ button: "right", timeout })
    await page.getByRole("menuitem", { name: "Edit" }).click({ timeout })
    if (url.includes("measured")) {
      await page.getByRole("button", { name: "Open the last" }).click()
      await onScroller(page, scroller => scroller.focus())
      await page.keyboard.press("End")
      const about = page.getByText(`About Person ${ROWS}`)
      // Not 1: Firefox can stop a pixel short.
      await expect(about).toBeInViewport({ ratio: 0.95 })
    }
  } catch (error) {
    failures.push(`the last row: ${error.message}`)
  }

  for (const gap of [300, 40]) {
    // Tried twice, for the reason test-scaled-scroll.mjs gives.
    const failure =
      (await wheelCheck(page, gap)) && (await wheelCheck(page, gap))
    if (failure) failures.push(failure)
  }
  await page.close()
  return [...failures, ...errors]
}

const outDir = mkdtempSync(join(tmpdir(), "niko-table-million-"))
const config = {
  configFile: false,
  root: resolve(import.meta.dirname, "../registry-svelte/million"),
  logLevel: "warn",
  resolve: { alias: svelteAliases },
  build: { outDir, emptyOutDir: true, chunkSizeWarningLimit: 2000 },
}
let server
let failed = false
try {
  await build({
    ...config,
    plugins: [tailwindcss(), svelte({ configFile: false })],
  })
  server = await preview({ ...config, preview: { port: 4380 } })
  const url = server.resolvedUrls.local[0]
  await Promise.all(
    names.map(async name => {
      const browser = await playwright[name].launch()
      try {
        const focus = async query => [
          ...(await checkFocus(browser, url + query)),
          ...(await checkTab(browser, name, url + query)),
        ]
        const all = async query => [
          ...(await check(browser, url + query)),
          ...(await focus(query)),
        ]
        for (const [what, run] of [
          ["fixed", () => all("")],
          ["measured", () => all("?measured")],
          ["1,000", () => focus("?small")],
          ["1,000 changed", () => checkTop(browser, `${url}?small&measured`)],
          [
            "1,000 uneven",
            async () => [
              ...(await checkTop(browser, `${url}?small&measured&uneven`)),
              ...(await checkUp(
                browser,
                name,
                `${url}?small&measured&uneven`,
                15_000,
              )),
            ],
          ],
          [
            "uneven",
            () => checkUp(browser, name, `${url}?measured&uneven`, 1_000_000),
          ],
          ["3", () => checkFew(browser, url + "?few")],
        ]) {
          const failures = await run()
          console.log(
            `${failures.length ? "FAIL" : "pass"}  ${name}, ${what} rows`,
          )
          for (const failure of failures) console.log(`  - ${failure}`)
          failed ||= failures.length > 0
        }
      } finally {
        await browser.close()
      }
    }),
  )
} finally {
  await server?.close()
  rmSync(outDir, { recursive: true, force: true })
}
process.exit(failed ? 1 : 0)
