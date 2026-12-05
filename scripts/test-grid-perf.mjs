#!/usr/bin/env node
/**
 * Niko Grid input latency on the homepage hero ("Grid" tab). Headless
 * Chromium loads the BUILT site, picks a base, sets the stress test to a row
 * count, and measures, per interaction, the time from the input event to the
 * next paint (the Event Timing API, the same number as INP; 8ms granularity):
 *
 * - click:  mouse-down on a cell (moves the selection outline);
 * - arrow:  ArrowDown on the focused cell;
 * - edit:   Enter on the focused cell (opens the editor), then Escape;
 * - save:   type a character in the editor and commit with Enter;
 * - checkbox: tick a row's checkbox (row selection);
 * - resize: release a column resize drag (widths apply on drag end);
 * - pin:    pick Pin to Left / Unpin in a column header menu.
 *
 * Prints the median per interaction, and fails when a median is over its
 * budget (`BUDGETS`; `edit` and `save` are reported only). Timing depends on the machine, so this is a
 * manual check (`pnpm test:grid-perf`), not a CI gate; the render-count unit
 * test (`data-grid-render-count.test.tsx`) guards the cause in CI.
 *
 * Usage: NODE_ENV=production pnpm build, then
 *   pnpm test:grid-perf [--rows 500000,10000] [--bases base,ui-sdk]
 *     [--budget 50] [--samples 9] [--url http://localhost:4321]
 *     [--profile <dir>]   (writes a .cpuprofile of the clicks per run)
 */
import { spawn, spawnSync } from "node:child_process"
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { chromium } from "playwright"

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const LABELS = {
  base: "Base UI",
  radix: "Radix UI",
  aria: "React Aria",
  "ui-sdk": "UI SDK",
}
const PORT = 4387
const TIMEOUT = 120_000

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`)
  return i === -1 ? fallback : process.argv[i + 1]
}

const ROWS = arg("rows", "500000").split(",").map(Number)
const BASES = arg("bases", "base,ui-sdk").split(",")
const BUDGET = Number(arg("budget", "50"))
const SAMPLES = Number(arg("samples", "9"))
const PROFILE_DIR = arg("profile")
/**
 * Budget per interaction. `pin` gets more: closing the menu and re-laying out
 * every column costs ~60-80ms at any row count. `edit` and `save` are not
 * gated: a save rebuilds the row model, which is O(rows).
 */
const BUDGETS = {
  click: BUDGET,
  arrow: BUDGET,
  checkbox: BUDGET,
  resize: BUDGET,
  pin: Math.max(BUDGET, 120),
}

/**
 * Starts `astro preview`; Astro runs it as a background server, so `stop`
 * shuts it down again (`astro preview stop`) unless it was already running.
 */
function startPreview() {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(
      join(repo, "node_modules/.bin/astro"),
      ["preview", "--port", String(PORT)],
      { cwd: repo, stdio: ["ignore", "pipe", "pipe"] },
    )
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
          if (ours)
            spawnSync(
              join(repo, "node_modules/.bin/astro"),
              ["preview", "stop"],
              {
                cwd: repo,
              },
            )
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

/** In the page: collect Event Timing entries (duration = input → next paint). */
function installObserver() {
  window.__gridPerf = []
  new PerformanceObserver(list => {
    for (const e of list.getEntries()) window.__gridPerf.push(e)
  }).observe({ type: "event", buffered: false, durationThreshold: 0 })
}

/** The longest Event Timing entry of the given types since `since`. */
async function latency(page, types, since) {
  // Entries arrive after the paint; give the observer a frame or two.
  await page.waitForTimeout(150)
  return page.evaluate(
    ({ types, since }) =>
      Math.max(
        0,
        ...window.__gridPerf
          .filter(e => types.includes(e.name) && e.startTime >= since)
          .map(e => e.duration),
      ),
    { types, since },
  )
}

const now = page => page.evaluate(() => performance.now())
const median = xs => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]

async function setRows(page, rows) {
  const label = `${rows.toLocaleString("en-US")} rows`
  await page.getByRole("button", { name: label, exact: true }).click()
  await page
    .getByText(`built ${rows.toLocaleString("en-US")} rows`)
    .waitFor({ timeout: TIMEOUT })
  await page.waitForTimeout(500)
}

/** A text cell (third column, opens an input on Enter) in rows 2..7. */
async function targets(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll("#showcase-panel-grid tbody tr")]
      .slice(2, 8)
      .map(tr =>
        tr.querySelectorAll("[data-cell]")[2].getAttribute("data-cell"),
      ),
  )
}

/** The `data-cell` id that draws the active-cell outline. */
const activeCell = page =>
  page.evaluate(
    () =>
      document
        .querySelector("#showcase-panel-grid [data-cell] > .border-2")
        ?.parentElement.getAttribute("data-cell") ?? null,
  )

async function expectActive(page, id) {
  const got = await activeCell(page)
  if (got !== id) throw new Error(`clicked ${id}, active cell is ${got}`)
}

async function measure(page, base, rows) {
  const ids = await targets(page)
  const cdp = PROFILE_DIR ? await page.context().newCDPSession(page) : null
  if (cdp) {
    await cdp.send("Profiler.enable")
    await cdp.send("Profiler.start")
  }
  const click = []
  for (let i = 0; i < SAMPLES; i++) {
    const id = ids[i % ids.length]
    const target = page.locator(`[data-cell="${id}"]`)
    await target.scrollIntoViewIfNeeded()
    const box = await target.boundingBox()
    const t = await now(page)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.up()
    click.push(await latency(page, ["pointerdown", "mousedown"], t))
    await expectActive(page, id)
  }
  if (cdp) {
    const { profile } = await cdp.send("Profiler.stop")
    mkdirSync(PROFILE_DIR, { recursive: true })
    writeFileSync(
      join(PROFILE_DIR, `click-${base}-${rows}.cpuprofile`),
      JSON.stringify(profile),
    )
  }
  const arrow = []
  for (let i = 0; i < SAMPLES; i++) {
    const t = await now(page)
    const before = await activeCell(page)
    await page.keyboard.press(i % 2 ? "ArrowUp" : "ArrowDown")
    arrow.push(await latency(page, ["keydown"], t))
    if ((await activeCell(page)) === before)
      throw new Error(`arrow key did not move the active cell (${before})`)
  }
  const edit = []
  for (let i = 0; i < SAMPLES; i++) {
    const t = await now(page)
    await page.keyboard.press("Enter")
    edit.push(await latency(page, ["keydown"], t))
    const editing = await page.evaluate(
      () => !!document.activeElement?.matches("[data-cell] input"),
    )
    if (!editing) throw new Error("Enter did not open the cell editor")
    await page.keyboard.press("Escape")
    await page.waitForTimeout(100)
  }
  // Save: type into the open editor and commit with Enter.
  const save = []
  for (let i = 0; i < SAMPLES; i++) {
    await page.keyboard.press("Enter")
    await page.keyboard.type(String(i))
    const t = await now(page)
    await page.keyboard.press("Enter")
    save.push(await latency(page, ["keydown"], t))
    await page.keyboard.press("ArrowUp")
    await page.waitForTimeout(100)
  }
  return {
    click: median(click),
    arrow: median(arrow),
    edit: median(edit),
    save: median(save),
    ...(await measureTableState(page, ids)),
  }
}

const CLICK_EVENTS = [
  "pointerdown",
  "mousedown",
  "pointerup",
  "mouseup",
  "click",
]
const grid = page => page.locator("#showcase-panel-grid")

/** Row checkbox, column resize (drag end) and column pin: table state. */
async function measureTableState(page, ids) {
  const checkbox = []
  for (let i = 0; i < SAMPLES; i++) {
    const row = ids[i % ids.length].split(":")[0]
    const tr = grid(page).locator(`tbody tr[data-row-id="${row}"]`)
    await tr.locator('td[data-col-id="select"]').hover()
    const box = tr.locator('td[data-col-id="select"] [role="checkbox"]')
    const before = await box.getAttribute("aria-checked")
    const t = await now(page)
    await box.click()
    checkbox.push(await latency(page, CLICK_EVENTS, t))
    if ((await box.getAttribute("aria-checked")) === before)
      throw new Error(`row checkbox of ${row} did not toggle`)
  }

  const resize = []
  const th = grid(page).locator("thead th").nth(2)
  const handle = th.locator('[data-slot="column-resize-handle"]')
  for (let i = 0; i < SAMPLES; i++) {
    const width = (await th.boundingBox()).width
    const hb = await handle.boundingBox()
    const x = hb.x + hb.width / 2
    const y = hb.y + hb.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + (i % 2 ? -24 : 24), y, { steps: 4 })
    const t = await now(page)
    await page.mouse.up()
    resize.push(await latency(page, ["pointerup", "mouseup", "click"], t))
    if ((await th.boundingBox()).width === width)
      throw new Error("column resize did not change the width")
  }

  const pin = []
  const name = await th.getAttribute("data-col-id")
  // Pin / unpin pairs, so the column ends where it started.
  for (let i = 0; i < SAMPLES + (SAMPLES % 2); i++) {
    const head = grid(page).locator(`thead th[data-col-id="${name}"]`)
    await page.locator('[role="menu"]').waitFor({ state: "detached" })
    await head.hover()
    await head.getByRole("button", { name: "Column Actions" }).click()
    const item = page.getByRole("menuitem", {
      name: i % 2 ? "Unpin" : "Pin to Left",
    })
    const t = await now(page)
    await item.click()
    pin.push(await latency(page, CLICK_EVENTS, t))
    await page.waitForTimeout(150)
  }
  return {
    checkbox: median(checkbox),
    resize: median(resize),
    pin: median(pin),
  }
}

async function run(browser, url, base) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  })
  await context.addInitScript(b => {
    localStorage.setItem("niko-table:base", b)
  }, base)
  await context.addInitScript(installObserver)
  const page = await context.newPage()
  const out = {}
  try {
    await page.goto(url + "/", { waitUntil: "load", timeout: TIMEOUT })
    await page.locator('[role="tab"][data-view="grid"]').click()
    const root = page.locator(
      `#showcase-panel-grid [data-preview-base="${base}"]`,
    )
    await root.locator("[data-cell]").first().waitFor({ timeout: TIMEOUT })
    for (const rows of ROWS) {
      await setRows(page, rows)
      out[rows] = await measure(page, base, rows)
      console.log(
        `${LABELS[base].padEnd(10)} ${String(rows).padStart(7)} rows  ` +
          Object.entries(out[rows])
            // Event Timing reports only events of 16ms or more.
            .map(
              ([k, v]) =>
                `${k} ${(v ? `${Math.round(v)}` : "<16").padStart(4)}ms`,
            )
            .join("  "),
      )
    }
  } finally {
    await context.close()
  }
  return out
}

async function main() {
  const server = arg("url")
    ? { url: arg("url"), stop() {} }
    : await startPreview()
  let browser
  const failures = []
  try {
    browser = await chromium.launch()
    for (const base of BASES) {
      const result = await run(browser, server.url, base)
      for (const [rows, r] of Object.entries(result)) {
        for (const [kind, budget] of Object.entries(BUDGETS)) {
          if (r[kind] > budget)
            failures.push(
              `${LABELS[base]} ${rows} rows: ${kind} ${Math.round(r[kind])}ms > ${budget}ms`,
            )
        }
      }
    }
  } finally {
    await browser?.close()
    server.stop()
  }
  if (failures.length) {
    console.error(`\nOver budget:\n  ${failures.join("\n  ")}`)
    process.exit(1)
  }
  console.log("\nAll medians within budget.")
}

await main()
