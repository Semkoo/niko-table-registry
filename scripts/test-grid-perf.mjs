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
 * - pin:    pick Pin to Left / Unpin in a column header menu;
 * - select all: tick the header checkbox (and check the selected count);
 * - sort:   Asc / Desc on First Name (and check the first row);
 * - filter: tick "Draft" in the Status faceted filter (and check its count);
 * - typing: one keystroke in the global search, until the letter is painted;
 * - search: the same keystroke, until the rows follow;
 * - scroll: drag the scrollbar from top to bottom over ~1.5s: the longest
 *   frame and the frames over 50ms, then the last row must render and take
 *   an edit;
 * - keys: Ctrl/Cmd+End must put the last row on screen (and take an edit),
 *   Ctrl/Cmd+Home row 0 (`keyEnd` is the keypress to next paint);
 * - wheel: a 300px wheel step in the middle moves the rows by at most that
 *   much (no jump; two rows of slack for height corrections).
 *
 * Past 15M px of rows (about 405k rows at 37px) the body scrolls scaled, so
 * these reach checks fail the run, at any row count.
 *
 * `--views table` measures the homepage "Table" tab (the paginated advanced
 * table) the same way where it applies: next page (`click`), sort, faceted
 * filter, search. Every view also reports `build` (stress test button click
 * to next paint, data and render) and `heap` (MB used after a GC, via CDP).
 *
 * Prints the median per interaction, and fails when a median is over its
 * budget (`BUDGETS`; `edit` and `save` are reported only). Timing depends on the machine, so this is a
 * manual check (`pnpm test:grid-perf`), not a CI gate; the render-count unit
 * test (`data-grid-render-count.test.tsx`) guards the cause in CI.
 *
 * Usage: NODE_ENV=production pnpm build, then
 *   pnpm test:grid-perf [--rows 500000,10000] [--bases base,ui-sdk]
 *     [--views grid,table] [--throttle 4] [--port 4387]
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
const TIMEOUT = 600_000

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`)
  return i === -1 ? fallback : process.argv[i + 1]
}

const ROWS = arg("rows", "500000").split(",").map(Number)
const BASES = arg("bases", "base,ui-sdk").split(",")
const VIEWS = arg("views", "grid").split(",")
/** CDP CPU slowdown (4 ≈ a mid-range phone or laptop). */
const THROTTLE = Number(arg("throttle", "1"))
const PORT = Number(arg("port", "4387"))
/** The grid example's row height (ROW_HEIGHT in grid-all-features.tsx). */
const ROW_HEIGHT = 37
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
  // Entries arrive after the paint: wait until the main thread is free (a
  // long task delays them past any fixed wait), then a little more.
  await page.evaluate(
    () =>
      new Promise(r =>
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r))),
      ),
  )
  await page.waitForTimeout(100)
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

const fmt = n => n.toLocaleString("en-US")
const compact = n =>
  new Intl.NumberFormat("en-US", { notation: "compact" }).format(n)
const panel = (page, view) => page.locator(`#showcase-panel-${view}`)

/** Builds `rows` rows with the stress test; returns build (ms) and heap (MB). */
async function setRows(page, view, rows) {
  // The buttons use compact labels ("1M rows"), like the examples.
  const button = panel(page, view).getByRole("button", {
    name: `${compact(rows)} rows`,
    exact: true,
  })
  const t = await now(page)
  await button.click({ timeout: TIMEOUT })
  await panel(page, view)
    .getByText(`built ${fmt(rows)} rows`)
    .waitFor({ timeout: TIMEOUT })
  const build = await latency(page, CLICK_EVENTS, t)
  await page.waitForTimeout(500)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send("HeapProfiler.collectGarbage")
  const { usedSize } = await cdp.send("Runtime.getHeapUsage")
  await cdp.detach()
  return { build, heap: usedSize / 2 ** 20 }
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
/** The clickable checkbox: React Aria hides its input inside a label. */
const checkboxRoot = box =>
  box.locator('xpath=ancestor-or-self::*[@data-slot="checkbox"][1]')

/** Row checkbox, column resize (drag end) and column pin: table state. */
async function measureTableState(page, ids) {
  const checkbox = []
  for (let i = 0; i < SAMPLES; i++) {
    const row = ids[i % ids.length].split(":")[0]
    const tr = grid(page).locator(`tbody tr[data-row-id="${row}"]`)
    await tr.locator('td[data-col-id="select"]').hover()
    // By role: React Aria renders a native checkbox, the others a span.
    const box = tr.getByRole("checkbox", { name: /^Toggle row/ })
    const before = await box.isChecked()
    const t = await now(page)
    await checkboxRoot(box).click()
    checkbox.push(await latency(page, CLICK_EVENTS, t))
    if ((await box.isChecked()) === before)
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

/** Opens a header menu and returns the latency of picking `item` in it. */
async function pickHeaderMenuItem(page, head, trigger, item) {
  await page.locator('[role="menu"]').waitFor({ state: "detached" })
  await head.hover()
  await head.getByRole("button", { name: trigger }).click()
  const target = page.getByRole("menuitem", { name: item, exact: true })
  const t = await now(page)
  await target.click()
  const ms = await latency(page, CLICK_EVENTS, t)
  await page.locator('[role="menu"]').waitFor({ state: "detached" })
  return ms
}

/** Sort a column Asc / Desc in turns; `check(dir)` verifies the order. */
async function measureSort(page, head, trigger, check) {
  const sort = []
  for (let i = 0; i < SAMPLES; i++) {
    const dir = i % 2 ? "Desc" : "Asc"
    sort.push(await pickHeaderMenuItem(page, head, trigger, dir))
    await check(dir)
  }
  await pickHeaderMenuItem(page, head, trigger, "Clear Sort")
  return median(sort)
}

/** Tick an option of a faceted filter on and off; returns median latency. */
async function measureFilter(page, openButton, option, check) {
  const filter = []
  await openButton.click()
  // An option on most bases, a menu item on React Aria.
  const item = page
    .locator('[role="option"],[role="menuitem"],[role="menuitemcheckbox"]')
    .filter({ hasText: option })
  await item.waitFor()
  await check(await item.innerText(), false)
  for (let i = 0; i < SAMPLES + (SAMPLES % 2); i++) {
    const t = await now(page)
    await item.click()
    filter.push(await latency(page, CLICK_EVENTS, t))
    if (i % 2 === 0) await check(await item.innerText(), true)
  }
  await page.keyboard.press("Escape")
  return median(filter)
}

/** Median input → paint of each keystroke typing `text` into the search. */
async function measureSearch(page, scope, input, text, check) {
  const typing = []
  const search = []
  for (let i = 0; i < SAMPLES; i++) {
    await input.fill("")
    await page.waitForTimeout(500)
    await input.focus()
    for (const ch of text) {
      // The letter shows first and the rows follow: time both, from the key.
      const table = scope.locator('[data-slot="table-container"]').first()
      await table.evaluate(box => {
        window.__rowsFollow = new Promise(done => {
          let from
          addEventListener("keydown", () => (from = performance.now()), {
            capture: true,
            once: true,
          })
          const stop = value => {
            observer.disconnect()
            done(value)
          }
          const observer = new MutationObserver(() =>
            requestAnimationFrame(() =>
              setTimeout(() => stop(performance.now() - from)),
            ),
          )
          observer.observe(box, {
            subtree: true,
            childList: true,
            characterData: true,
          })
          // A letter that leaves the rows on screen as they were.
          setTimeout(stop, 2_500, null)
        })
      })
      const t = await now(page)
      await page.keyboard.type(ch)
      typing.push(await latency(page, ["keydown", "keypress", "input"], t))
      const ms = await page.evaluate(() => window.__rowsFollow)
      if (ms !== null) search.push(ms)
    }
    await check()
  }
  await input.fill("")
  await page.waitForTimeout(500)
  return { typing: median(typing), search: median(search) }
}

const cellText = (row, col) =>
  row.locator(`td[data-col-id="${col}"]`).innerText()

/** Grid: select all, sort, filter, search, scroll to (and edit) the last row. */
async function measureGridMore(page, rows) {
  const g = grid(page)
  const firstRow = () => g.locator("tbody tr[data-row-id]").first()
  const scroller = g.locator('[data-slot="table-container"]')
  const toTop = () => scroller.evaluate(el => (el.scrollTop = 0))

  // Scroll: drag the scrollbar top to bottom, one jump per frame.
  await toTop()
  await page.waitForTimeout(300)
  const frames = await scroller.evaluate(
    el =>
      new Promise(done => {
        const gaps = []
        let longTasks = 0
        const obs = new PerformanceObserver(l => {
          longTasks += l.getEntries().length
        })
        obs.observe({ type: "longtask" })
        const steps = 90
        let k = 0
        let last = performance.now()
        const tick = t => {
          gaps.push(t - last)
          last = t
          el.scrollTop = ((el.scrollHeight - el.clientHeight) * ++k) / steps
          if (k < steps) requestAnimationFrame(tick)
          else
            setTimeout(() => {
              obs.disconnect()
              done({
                maxFrame: Math.max(...gaps.slice(1)),
                slowFrames: gaps.filter(x => x > 50).length,
                longTasks,
                scrollHeight: el.scrollHeight,
              })
            }, 300)
        }
        requestAnimationFrame(tick)
      }),
  )
  await page.waitForTimeout(500)
  const lastId = await g
    .locator("tbody tr[data-row-id]")
    .last()
    .getAttribute("data-row-id")
  const wantLast = `row-${rows - 1}`
  let lastEdit = "skipped"
  if (lastId !== wantLast) {
    console.error(
      `  ! scrolled to the bottom: last rendered row is ${lastId}, expected ${wantLast} ` +
        `(scrollHeight ${frames.scrollHeight}px, rows x ${ROW_HEIGHT}px = ${rows * ROW_HEIGHT}px)`,
    )
  } else {
    const row = g.locator(`tbody tr[data-row-id="${wantLast}"]`)
    const cell = row.locator("[data-cell]").nth(2)
    await cell.click()
    await page.keyboard.press("Enter")
    await page.keyboard.type("z")
    await page.keyboard.press("Enter")
    await page.waitForTimeout(200)
    lastEdit = (await cell.innerText()).trim().endsWith("z") ? "ok" : "FAILED"
  }
  await toTop()
  await page.waitForTimeout(300)
  const keys = await checkKeyboardEnds(page, rows)
  const wheel = await checkWheelStep(page)
  await toTop()
  await page.waitForTimeout(300)

  // Select all, and its count.
  const all = g.getByRole("checkbox", { name: "Select all rows" })
  const selectAll = []
  for (let i = 0; i < SAMPLES + (SAMPLES % 2); i++) {
    const t = await now(page)
    await checkboxRoot(all).click()
    selectAll.push(await latency(page, CLICK_EVENTS, t))
    if (i % 2 === 0) {
      const bar = await g
        .getByText(/rows? selected/)
        .locator("..")
        .innerText()
      const n = Number(/(\d[\d,]*)/.exec(bar)?.[1].replace(/,/g, ""))
      if (n !== rows) throw new Error(`select all: ${n} selected of ${rows}`)
    }
  }

  // Sort First Name (FIRST: Ava is first, Olivia last).
  const head = g.locator('thead th[data-col-id="firstName"]')
  const sort = await measureSort(page, head, "Column Actions", async dir => {
    await toTop()
    await page.waitForTimeout(100)
    const got = await cellText(firstRow(), "firstName")
    const want = dir === "Asc" ? "Ava" : "Olivia"
    if (got.trim() !== want) throw new Error(`sort ${dir}: first is ${got}`)
  })

  // Status "Draft" is every 4th row.
  const filter = await measureFilter(
    page,
    // The toolbar trigger, not the "Status" column title button.
    g.locator("[aria-expanded]").filter({ hasText: /^Status/ }),
    /Draft/,
    async (_label, on) => {
      if (!on) return
      const got = await cellText(firstRow(), "status")
      if (!got.includes("Draft")) throw new Error(`filter: first is ${got}`)
    },
  )

  // Search "kai": every 8th row (FIRST has 8 names).
  const { typing, search } = await measureSearch(
    page,
    g,
    g.getByPlaceholder("Search rows..."),
    "kai",
    async () => {
      const got = await cellText(firstRow(), "firstName")
      if (got.trim() !== "Kai") throw new Error(`search: first is ${got}`)
    },
  )
  return {
    selectAll: median(selectAll),
    sort,
    filter,
    typing,
    search,
    scrollMaxFrame: frames.maxFrame,
    scrollSlowFrames: frames.slowFrames,
    scrollLongTasks: frames.longTasks,
    lastRow: lastId === wantLast ? "ok" : `FAILED (${lastId})`,
    lastEdit,
    ...keys,
    wheel,
  }
}

/** Is `row-<index>` rendered and fully inside the scroll viewport? */
async function rowOnScreen(page, index) {
  const g = grid(page)
  const row = g.locator(`tbody tr[data-row-id="row-${index}"]`)
  if ((await row.count()) === 0) return false
  const box = await row.boundingBox()
  const view = await g.locator('[data-slot="table-container"]').boundingBox()
  return (
    box !== null &&
    view !== null &&
    box.y >= view.y - 1 &&
    box.y + box.height <= view.y + view.height + 1
  )
}

/**
 * Keyboard reach: Ctrl/Cmd+End from the first cell lands on the last row
 * (rendered and on screen), the row takes an edit, and Ctrl/Cmd+Home goes
 * back to row 0. Past MAX_SCROLL_HEIGHT this goes through scaled scrolling.
 */
async function checkKeyboardEnds(page, rows) {
  const g = grid(page)
  const first = g.locator('tbody tr[data-row-id="row-0"] [data-cell]').nth(2)
  await first.click()
  const t = await now(page)
  await page.keyboard.press("ControlOrMeta+End")
  const keyEnd = await latency(page, ["keydown"], t)
  await page.waitForTimeout(500)
  let keyLast = (await rowOnScreen(page, rows - 1)) ? "ok" : "FAILED"
  if (keyLast === "ok") {
    const cell = g
      .locator(`tbody tr[data-row-id="row-${rows - 1}"] [data-cell]`)
      .nth(3)
    await cell.click()
    await page.keyboard.press("Enter")
    await page.keyboard.type("y")
    await page.keyboard.press("Enter")
    await page.waitForTimeout(200)
    if (!(await cell.innerText()).trim().endsWith("y")) keyLast = "FAILED edit"
    // A few rows up by key stays on screen (1:1 near the end).
    for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowUp")
    await page.waitForTimeout(200)
    if (!(await rowOnScreen(page, rows - 3))) keyLast = "FAILED ArrowUp"
  }
  await page.keyboard.press("ControlOrMeta+Home")
  await page.waitForTimeout(500)
  const keyFirst = (await rowOnScreen(page, 0)) ? "ok" : "FAILED"
  await page.keyboard.press("Escape")
  return { keyEnd, keyLast, keyFirst }
}

/**
 * Wheel in the middle of the list moves the rows by exactly the wheel delta
 * (no jump), even when the list is scaled.
 */
async function checkWheelStep(page) {
  const g = grid(page)
  const scroller = g.locator('[data-slot="table-container"]')
  await scroller.scrollIntoViewIfNeeded()
  await scroller.evaluate(el => {
    el.scrollTop = Math.round((el.scrollHeight - el.clientHeight) / 2)
  })
  await page.waitForTimeout(400)
  // Row positions relative to the scroll box, so a page scroll can't count.
  const pick = id =>
    scroller.evaluate((el, id) => {
      const view = el.getBoundingClientRect().top
      const row = id
        ? el.querySelector(`tbody tr[data-row-id="${id}"]`)
        : [...el.querySelectorAll("tbody tr[data-row-id]")].find(
            r => r.getBoundingClientRect().top > view + 100,
          )
      return row
        ? {
            id: row.dataset.rowId,
            y: row.getBoundingClientRect().top - view,
            top: el.scrollTop,
          }
        : null
    }, id)
  const before = await pick()
  const box = await scroller.boundingBox()
  if (!before || !box) return "FAILED (no row)"
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  const STEP = 300
  await page.mouse.wheel(0, STEP)
  await page.waitForTimeout(800)
  const after = await pick(before.id)
  if (!after) return `FAILED (${before.id} gone)`
  const moved = before.y - after.y
  // Scaled, the thumb is re-synced under the rows when scrolling stops, so
  // compare the rows with the wheel step, not with scrollTop. A scaled jump
  // would move them thousands of pixels; allow two rows for corrections.
  return moved > 0 && moved <= STEP + 2 * ROW_HEIGHT
    ? "ok"
    : `FAILED (rows moved ${moved}px for a ${STEP}px wheel step)`
}

/** Table tab (paginated): next page, sort, faceted filter, search. */
async function measureTable(page, rows) {
  const tp = panel(page, "table")
  const firstRow = () => tp.locator("tbody tr[data-row-id]").first()
  const pageOf = async () => {
    const label = await tp
      .getByLabel(/^Page \d+ of \d+$/)
      .getAttribute("aria-label")
    return label.match(/\d+/g).map(Number)
  }
  const pageSize = await tp.locator("tbody tr[data-row-id]").count()
  const [, pages] = await pageOf()
  if (pages !== Math.ceil(rows / pageSize))
    throw new Error(
      `rows: ${pages} pages of ${pageSize}, expected ${rows} rows`,
    )

  const click = []
  for (let i = 0; i < SAMPLES; i++) {
    const t = await now(page)
    await tp
      .getByRole("button", {
        name: i % 2 ? /^Go to previous page/ : /^Go to next page/,
      })
      .click()
    click.push(await latency(page, CLICK_EVENTS, t))
    const [at] = await pageOf()
    if (at !== (i % 2 ? 1 : 2)) throw new Error(`paging: on page ${at}`)
  }
  if ((await pageOf())[0] !== 1)
    await tp.getByRole("button", { name: /^Go to previous page/ }).click()

  // By name, CATALOG's "Air Jordan 1" is first and "XPS 15 Laptop #N" last.
  const head = tp.locator('thead th[data-col-id="name"]')
  const sort = await measureSort(page, head, "Sort column", async dir => {
    const got = (await cellText(firstRow(), "name")).trim()
    const want = dir === "Asc" ? /^Air Jordan 1$/ : /^XPS 15 Laptop/
    if (!want.test(got)) throw new Error(`sort ${dir}: first is ${got}`)
  })

  // Category "Clothing" is 2 of the 15 products the rows cycle through (the
  // 11th and 12th); the pages must add up to them.
  const clothing =
    Math.floor(rows / 15) * 2 + Math.min(2, Math.max(0, (rows % 15) - 10))
  const filter = await measureFilter(
    page,
    tp
      .locator('thead th[data-col-id="category"]')
      .getByRole("button", { name: "Filter column" }),
    /Clothing/,
    async (_label, on) => {
      if (on && (await pageOf())[1] !== Math.ceil(clothing / pageSize))
        throw new Error(`filter: ${(await pageOf())[1]} pages`)
    },
  )

  const { typing, search } = await measureSearch(
    page,
    tp,
    tp.getByPlaceholder("Search products..."),
    "jordan",
    async () => {
      const got = await firstRow().innerText()
      if (!got.includes("Jordan")) throw new Error(`search: first row ${got}`)
    },
  )
  return { click: median(click), sort, filter, typing, search }
}

const show = v => (typeof v !== "number" ? v : v ? `${Math.round(v)}` : "<16")

async function run(browser, url, base, view) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  })
  await context.addInitScript(b => {
    localStorage.setItem("niko-table:base", b)
  }, base)
  await context.addInitScript(installObserver)
  const page = await context.newPage()
  if (THROTTLE > 1) {
    const cdp = await context.newCDPSession(page)
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: THROTTLE })
  }
  const out = {}
  try {
    await page.goto(url + "/", { waitUntil: "load", timeout: TIMEOUT })
    await page.locator(`[role="tab"][data-view="${view}"]`).click()
    const root = panel(page, view).locator(`[data-preview-base="${base}"]`)
    await root.locator("tbody tr").first().waitFor({ timeout: TIMEOUT })
    // The showcase opens on the filter menu, and the table on its (mocked)
    // server: the Status filter is in Faceted, and the rows are client-side.
    const mode = root.getByRole("button", {
      name: view === "grid" ? "Faceted" : "Client-side",
      exact: true,
    })
    // Hydrated: React has attached its props. A click before that does nothing.
    await page.waitForFunction(
      button => Object.keys(button).some(key => key.startsWith("__reactProps")),
      await mode.elementHandle(),
      { timeout: TIMEOUT },
    )
    await mode.click()
    if ((await mode.getAttribute("aria-pressed")) !== "true")
      throw new Error("the showcase did not switch its mode")
    // The rows are server-rendered: wait for the island to hydrate before
    // clicking the stress test, or the click is lost.
    await panel(page, view)
      .locator("astro-island:not([ssr])")
      .first()
      .waitFor({ state: "attached", timeout: TIMEOUT })
    for (const rows of ROWS) {
      const built = await setRows(page, view, rows)
      out[rows] =
        view === "grid"
          ? {
              ...built,
              ...(await measure(page, base, rows)),
              ...(await measureGridMore(page, rows)),
            }
          : { ...built, ...(await measureTable(page, rows)) }
      console.log(
        `${view.padEnd(5)} ${LABELS[base].padEnd(10)} ${String(rows).padStart(7)} rows` +
          (THROTTLE > 1 ? ` (CPU /${THROTTLE})` : "") +
          `  ${Object.entries(out[rows])
            // Event Timing reports only events of 16ms or more.
            .map(([k, v]) => `${k} ${show(v)}`)
            .join("  ")}`,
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
      if (!VIEWS.includes("grid")) continue
      const result = await run(browser, server.url, base, "grid")
      for (const [rows, r] of Object.entries(result)) {
        for (const kind of [
          "lastRow",
          "lastEdit",
          "keyLast",
          "keyFirst",
          "wheel",
        ])
          if (String(r[kind]).startsWith("FAILED"))
            failures.push(`${LABELS[base]} ${rows} rows: ${kind} ${r[kind]}`)
        for (const [kind, budget] of Object.entries(BUDGETS)) {
          if (r[kind] > budget)
            failures.push(
              `${LABELS[base]} ${rows} rows: ${kind} ${Math.round(r[kind])}ms > ${budget}ms`,
            )
        }
      }
    }
    if (VIEWS.includes("table"))
      for (const base of BASES) await run(browser, server.url, base, "table")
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
