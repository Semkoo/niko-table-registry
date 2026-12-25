#!/usr/bin/env node
/**
 * Scaled virtual scrolling in Chromium, Firefox and WebKit. Past 15,000,000px
 * of rows the virtualized body scrolls scaled (`lib/scaled-scroll.ts`), and
 * each engine scrolls a little differently (scroll anchoring, `scrollend`),
 * so this loads the BUILT homepage Grid tab at 1M rows in each and checks:
 *
 * - Ctrl/Cmd+End shows row 1,000,000 and the row takes an edit;
 * - Ctrl/Cmd+Home shows row 1;
 * - a scrollbar jump to the middle and to the bottom shows a gapless run of
 *   rows (the bottom one ends at row 1,000,000);
 * - 5 wheel steps of 120px move the rows 600px, both 300ms apart (each step
 *   ends before the next: the re-sync after scrolling stops must not undo
 *   it) and 40ms apart.
 *
 * Not a timing test. Usage: NODE_ENV=production pnpm build, then
 *   pnpm test:scaled-scroll [--browsers chromium,firefox,webkit]
 *     [--url http://localhost:4321]
 */
import { spawn, spawnSync } from "node:child_process"
import { dirname, join, resolve } from "node:path"
import { realpathSync } from "node:fs"
import { fileURLToPath } from "node:url"
import * as playwright from "playwright"

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const ROWS = 1_000_000
const ROW_HEIGHT = 37
const WHEEL_STEP = 120
const WHEEL_STEPS = 5
/** Rows of slack on a wheel check, for partial rows at either edge. */
const WHEEL_SLACK = 1

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`)
  return i === -1 ? fallback : process.argv[i + 1]
}

/** Starts `astro preview`; resolves with its URL and a `stop`. */
function startPreview() {
  return new Promise((resolvePromise, reject) => {
    const astro = join(repo, "node_modules/.bin/astro")
    const child = spawn(astro, ["preview", "--port", "4331"], {
      cwd: repo,
      stdio: ["ignore", "pipe", "pipe"],
    })
    let output = ""
    const onData = data => {
      output += data
      const url = /(http:\/\/localhost:\d+)/.exec(output)?.[1]
      if (!url) return
      const ours = !output.includes("already running")
      resolvePromise({
        url,
        stop() {
          child.kill()
          if (ours) spawnSync(astro, ["preview", "stop"], { cwd: repo })
        },
      })
    }
    child.stdout.on("data", onData)
    child.stderr.on("data", onData)
    child.on("exit", code => {
      if (!/http:\/\/localhost/.test(output))
        reject(new Error(`astro preview exited (${code}):\n${output}`))
    })
  })
}

/**
 * Row numbers on screen (the gutter's "Select row N" labels), ascending.
 * Overscan rows are rendered but out of view, so a row counts only when its
 * middle is inside the scroll box, below the sticky header.
 */
export const visibleRows = page =>
  page.evaluate(() => {
    const scroller = [...document.querySelectorAll("*")].find(
      el => el.scrollHeight > 1e6 && el.clientHeight < 2000,
    )
    const box = scroller.getBoundingClientRect()
    const top =
      scroller.querySelector("thead")?.getBoundingClientRect().bottom ?? box.top
    return [...scroller.querySelectorAll('[aria-label^="Select row "]')]
      .filter(el => {
        const row = el.getBoundingClientRect()
        const middle = row.top + row.height / 2
        return row.height > 0 && middle > top && middle < box.bottom
      })
      .map(el => Number(el.getAttribute("aria-label").slice(11)))
      .sort((x, y) => x - y)
  })

/** Runs `fn(scroller, arg)` in the page on the grid's scroll element. */
export const onScroller = (page, fn, value) =>
  page.evaluate(
    ([source, v]) => {
      const scroller = [...document.querySelectorAll("*")].find(
        el => el.scrollHeight > 1e6 && el.clientHeight < 2000,
      )
      return new Function(
        "scroller",
        "value",
        `return (${source})(scroller, value)`,
      )(scroller, v)
    },
    [fn.toString(), value],
  )

export async function wheelCheck(page, gap) {
  const center = await onScroller(page, scroller => {
    scroller.scrollIntoView({ block: "center" })
    scroller.scrollTop = (scroller.scrollHeight - scroller.clientHeight) * 0.37
    const box = scroller.getBoundingClientRect()
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  })
  await page.waitForTimeout(1500)
  const before = (await visibleRows(page))[0]
  await page.mouse.move(center.x, center.y)
  for (let i = 0; i < WHEEL_STEPS; i++) {
    await page.mouse.wheel(0, WHEEL_STEP)
    await page.waitForTimeout(gap)
  }
  await page.waitForTimeout(1500)
  const moved = (await visibleRows(page))[0] - before
  const expected = Math.round((WHEEL_STEP * WHEEL_STEPS) / ROW_HEIGHT)
  return Math.abs(moved - expected) <= WHEEL_SLACK
    ? null
    : `wheel steps ${gap}ms apart moved ${moved} rows, expected ${expected}`
}

async function check(browser, url) {
  const failures = []
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
  await page.goto(`${url}/?demo=grid`, { waitUntil: "load" })
  const button = page.getByRole("button", { name: "1M rows" }).last()
  const built = page.getByText(/built 1,000,000 rows/)
  // The button does nothing until the island hydrates: click until it builds.
  await button.waitFor()
  for (let i = 0; i < 20 && !(await built.isVisible()); i++) {
    await button.click()
    await built.waitFor({ timeout: 15_000 }).catch(() => {})
  }
  await built.waitFor({ timeout: 120_000 })

  await page.locator('tr:has([aria-label="Select row 1"]) td').nth(1).click()
  await page.keyboard.press("ControlOrMeta+End")
  await page.waitForTimeout(1500)
  let rows = await visibleRows(page)
  if (rows.at(-1) !== ROWS)
    failures.push(`Ctrl/Cmd+End: last row on screen is ${rows.at(-1)}`)

  await page.keyboard.press("Home")
  await page.keyboard.type("Zed")
  await page.keyboard.press("Enter")
  await page.waitForTimeout(500)
  const edited = await page
    .locator(`tr:has([aria-label="Select row ${ROWS}"])`)
    .innerText()
    .catch(() => "")
  if (!edited.includes("Zed"))
    failures.push("the last row did not take an edit")

  await page.keyboard.press("ControlOrMeta+Home")
  await page.waitForTimeout(1500)
  rows = await visibleRows(page)
  if (rows[0] !== 1) failures.push(`Ctrl/Cmd+Home: first row is ${rows[0]}`)

  for (const fraction of [0.5, 1]) {
    await onScroller(
      page,
      (scroller, f) => {
        scroller.scrollTop = (scroller.scrollHeight - scroller.clientHeight) * f
      },
      fraction,
    )
    await page.waitForTimeout(1500)
    rows = await visibleRows(page)
    const gapless = rows.every((row, i) => i === 0 || row === rows[i - 1] + 1)
    if (rows.length === 0 || !gapless)
      failures.push(`scrollbar jump to ${fraction}: rows are missing`)
    if (fraction === 1 && rows.at(-1) !== ROWS)
      failures.push(`scrollbar jump to the bottom ends at row ${rows.at(-1)}`)
  }

  for (const gap of [300, 40]) {
    // A slow wheel step can still lose some pixels in WebKit or Firefox on
    // a busy CI machine (about 1 run in 15, #338). Retry once: a regression
    // fails both tries, the known flake rarely does.
    let failure = await wheelCheck(page, gap)
    if (failure) {
      console.log(`  (retrying once: ${failure})`)
      failure = await wheelCheck(page, gap)
    }
    if (failure) failures.push(failure)
  }
  await page.close()
  return failures
}

async function main() {
  const names = arg("browsers", "chromium,firefox,webkit").split(",")
  const given = arg("url")
  const preview = given ? null : await startPreview()
  const url = given ?? preview.url
  let failed = false
  try {
    for (const name of names) {
      const browser = await playwright[name].launch()
      try {
        const failures = await check(browser, url)
        console.log(`${name.padEnd(9)} ${failures.length ? "FAIL" : "pass"}`)
        for (const failure of failures) console.log(`  - ${failure}`)
        failed ||= failures.length > 0
      } finally {
        await browser.close()
      }
    }
  } finally {
    preview?.stop()
  }
  process.exit(failed ? 1 : 0)
}

// Not when another test takes its checks (test-svelte-scaled-scroll.mjs).
if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === realpathSync(process.argv[1])
)
  main().catch(error => {
    console.error(error)
    process.exit(1)
  })
