#!/usr/bin/env node
/**
 * Dragging in a Svelte table, next to what else a page has, in Chromium, Firefox
 * and WebKit. The docs' examples have no such page, so this builds
 * `registry-svelte/drag` into a temporary folder.
 *
 * - in a header to drag, a click works on a button, a filter menu, a checkbox and
 *   an input, the mouse selects text in the input, and the resize grip resizes;
 *   the header itself still drags;
 * - a row or column that goes away while it is dragged ends the drag: nothing
 *   stays behind, no order is saved, and the page gets its keys back;
 * - what is let go while the table scrolls by itself lands at that moment's place,
 *   and the table stops;
 * - what is dropped after a wheel scroll lands under the mouse, also when that has
 *   not moved since;
 * - the same in the view menu, and the page scrolls after it;
 * - an arrow key scrolls the page before and after a drag by key, and not during
 *   one, also when the page has loaded its rows again, or keeps room free for a
 *   header where a menu lies.
 *
 * Usage: pnpm test:drag:svelte [--browsers chromium,firefox,webkit]
 *   [--only <text>]
 */
import assert from "node:assert/strict"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { svelte } from "@sveltejs/vite-plugin-svelte"
import tailwindcss from "@tailwindcss/vite"
import * as playwright from "playwright"
import { expect } from "playwright/test"
import { build, preview } from "vite"
import { svelteAliases } from "../registry-svelte/aliases.ts"
import { freePort } from "./free-port.mjs"

const at = process.argv.indexOf("--browsers")
const names = (
  at === -1 ? "chromium,firefox,webkit" : process.argv[at + 1]
).split(",")

const onlyAt = process.argv.indexOf("--only")
const only = onlyAt !== -1 && process.argv[onlyAt + 1]

const head = (page, id) => page.locator(`thead th[data-col-id=${id}]`)
const heads = page =>
  page
    .locator("thead th")
    .evaluateAll(cells => cells.map(cell => cell.dataset.colId))
const dragged = page => page.locator("[data-dnd-dragging]")

/** Presses the mouse in the middle, and moves it `by` pixels. */
async function press(page, target, by, axis = "x") {
  const box = await target.boundingBox()
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (let i = 1; i <= 10; i++) {
    const to = { ...from, [axis]: from[axis] + (by * i) / 10 }
    await page.mouse.move(to.x, to.y)
    await page.waitForTimeout(20)
  }
}

/** Nothing of a drag is left, and the page's keys do what they always do. */
async function checkFree(page) {
  await expect(dragged(page)).toHaveCount(0)
  await expect(page.locator("[data-dnd-placeholder]")).toHaveCount(0)
  const input = page.getByLabel("Outside")
  await input.focus()
  await page.keyboard.type("Row 5")
  await page.keyboard.press("ArrowLeft")
  await page.keyboard.type("x")
  assert.equal(await input.inputValue(), "Row x5", "typed in an input")
  await page.keyboard.press("Tab")
  assert.ok(await input.evaluate(el => el !== document.activeElement), "Tab")
  await expect(page.locator("[role=status]").last()).toHaveText(
    "Move cancelled.",
  )
}

const checks = {
  async "controls in a header"(page) {
    await head(page, "name").getByRole("button", { name: "Plain" }).click()
    await expect(page.locator("output")).toHaveText("1")

    await head(page, "select").getByRole("checkbox").click()
    await expect(head(page, "select").getByRole("checkbox")).toBeChecked()

    await head(page, "city").getByRole("button").first().click()
    await page.getByRole("option", { name: /Oslo/ }).click()
    await page.keyboard.press("Escape")
    await expect(page.locator("tbody tr[data-row-id]")).toHaveCount(2)

    const input = head(page, "age").getByRole("textbox")
    await input.click()
    await expect(input).toBeFocused()
    await press(page, input, 50)
    await page.waitForTimeout(300)
    await expect(dragged(page)).toHaveCount(0)
    await page.mouse.up()
    assert.ok(
      await input.evaluate(el => el.selectionEnd > el.selectionStart),
      "the mouse selects text",
    )

    const width = async () => (await head(page, "city").boundingBox()).width
    const before = await width()
    await press(page, head(page, "city").getByRole("separator"), 60)
    await expect(dragged(page)).toHaveCount(0)
    await page.mouse.up()
    assert.ok((await width()) > before + 30, "the grip resizes")
    assert.deepEqual(await heads(page), ["select", "name", "city", "age"])

    // From the button, but further than a click.
    await press(page, head(page, "name").getByRole("button").first(), 210)
    await page.mouse.up()
    await expect
      .poll(() => heads(page))
      .toEqual(["select", "city", "name", "age"])
    await expect(page.locator("output")).toHaveText("1")
  },

  async "a column goes away"(page) {
    for (const how of ["mouse", "keyboard"]) {
      if (how === "mouse") await press(page, head(page, "city"), 60)
      else {
        await head(page, "city").focus()
        await page.keyboard.press("Space")
        await expect(dragged(page)).toHaveCount(1)
        await page.keyboard.press("ArrowRight")
      }
      await expect(dragged(page)).toHaveCount(1)
      await page.evaluate(() => window.without("city"))
      if (how === "mouse") await page.mouse.up()
      await checkFree(page)
      await page.evaluate(() => window.reset())
      assert.deepEqual(await page.evaluate(() => window.order()), [], how)
      await page.getByLabel("Outside").fill("")
    }
  },

  async "a row goes away"(page, query) {
    for (const how of ["mouse", "keyboard"]) {
      const handle = page
        .locator("tr[data-row-id='2']")
        .getByRole("button", { name: "Drag to reorder" })
      if (how === "mouse") await press(page, handle, 60, "y")
      else {
        await handle.focus()
        await page.keyboard.press("Space")
        await expect(dragged(page)).toHaveCount(1)
        await page.keyboard.press("ArrowDown")
      }
      await expect(dragged(page)).toHaveCount(1)
      if (query === "?long") {
        // Out of view is not gone.
        await page
          .locator("[data-slot=table-container]")
          .evaluate(el => (el.scrollTop = 9000))
        await page.waitForTimeout(400)
        await expect(dragged(page)).toHaveCount(1)
      }
      await page.evaluate(() => window.without("2"))
      if (how === "mouse") await page.mouse.up()
      await checkFree(page)
      await page
        .locator("[data-slot=table-container]")
        .evaluate(el => (el.scrollTop = 0))
      await page.evaluate(() => window.reset())
      await expect
        .poll(() =>
          page
            .locator("tbody tr[data-row-id]")
            .evaluateAll(rows =>
              rows.slice(0, 4).map(row => row.dataset.rowId),
            ),
        )
        .toEqual(["1", "2", "3", "4"])
      await page.getByLabel("Outside").fill("")
    }
  },

  async "a drop after the wheel"(page, query) {
    const isWide = query === "?wide"
    const [axis, size] = isWide ? ["x", "width"] : ["y", "height"]
    const target = isWide
      ? head(page, "city")
      : page.locator("tr[data-row-id='2']")
    await press(
      page,
      isWide ? target : target.getByRole("button", { name: /^Drag/ }),
      isWide ? 60 : 100,
      axis,
    )
    await expect(dragged(page)).toHaveCount(1)
    const pointer = await dragged(page).evaluate((el, axis) => {
      const { x, y, width, height } = el.getBoundingClientRect()
      return axis === "x" ? x + width / 2 : y + height / 2
    }, axis)
    const box = page.locator("[data-slot=table-container]")
    // Fast: there and still before anything else can happen.
    for (let i = 0; i < 10; i++)
      await page.mouse.wheel(...(isWide ? [180, 0] : [0, 700]))
    await expect
      .poll(() => box.evaluate(el => el.scrollLeft + el.scrollTop))
      .toBeGreaterThan(1000)
    await page.waitForTimeout(700)
    await page.mouse.up()
    await expect(dragged(page)).toHaveCount(0)
    const place = await target.boundingBox()
    assert.ok(place, "it is where the mouse is")
    const distance = Math.abs(place[axis] + place[size] / 2 - pointer)
    assert.ok(distance <= place[size], `${distance}px from the mouse`)
  },

  async "a drop outside"(page, query) {
    const isWide = query === "?wide"
    const isList = query.includes("list")
    const [axis, size, scroll] = isWide
      ? ["x", "width", "scrollLeft"]
      : ["y", "height", "scrollTop"]
    const handle = isWide
      ? head(page, "name")
      : isList
        ? page.getByRole("button", { name: "Move 2", exact: true })
        : page
            .locator("tr[data-row-id='2']")
            .getByRole("button", { name: /^Drag/ })
    const box = page.locator(
      isList ? "[data-scroll]" : "[data-slot=table-container]",
    )
    if (isWide) await page.setViewportSize({ width: 900, height: 700 })
    // The table scrolls by itself, also with the mouse past its edge.
    await press(page, handle, isWide ? 640 : isList ? 90 : 400, axis)
    if (isWide) await page.mouse.move(841, 133)
    await expect
      .poll(() => box.evaluate((el, scroll) => el[scroll], scroll))
      .toBeGreaterThan(200)
    await box.evaluate((el, scroll) => {
      const note = () => (window.atDrop = el[scroll])
      addEventListener("pointerup", note, { capture: true, once: true })
    }, scroll)
    await page.mouse.up()
    await expect(dragged(page)).toHaveCount(0)
    await page.waitForTimeout(200)
    const place = await handle
      .locator(
        isList
          ? "xpath=ancestor::*[@role='listitem']"
          : "xpath=ancestor-or-self::*[self::tr or self::th][1]",
      )
      .boundingBox()
    const view = await box.boundingBox()
    assert.ok(place, "it is where the mouse is")
    const after = await box.evaluate(
      (el, scroll) => el[scroll] - window.atDrop,
      scroll,
    )
    // Firefox itself moves the table by a part of it, for what it takes away.
    const most = isWide ? 2 : place[size]
    assert.ok(Math.abs(after) <= most, `it scrolled on, by ${after}px`)
    const distance = place[axis] + place[size] / 2 - (view[axis] + view[size])
    assert.ok(
      Math.abs(distance) <= place[size] * (isWide ? 1 : 1.6),
      `${distance}px from the edge`,
    )
  },

  async "arrow keys"(page, query) {
    const isList = query.includes("list")
    const isMenu = query === "?menu"
    const isColumns = query === ""
    const [forth, back] = isColumns
      ? ["ArrowRight", "ArrowLeft"]
      : ["ArrowDown", "ArrowUp"]
    await page.setViewportSize({ width: 390, height: 700 })
    if (isMenu) {
      await page.addStyleTag({
        content:
          "html { scroll-padding-top: 300px } body { padding-top: 900px }",
      })
      await page.getByRole("combobox", { name: "Toggle columns" }).click()
    }
    const handle = isMenu
      ? page.getByRole("button", { name: "Reorder Name" })
      : isList
        ? page.getByRole("button", { name: "Move 2", exact: true })
        : isColumns
          ? head(page, "name")
          : page
              .locator("tr[data-row-id='2']")
              .getByRole("button", { name: /^Drag/ })
    const order = () =>
      isMenu
        ? page
            .getByRole("button", { name: /^Reorder/ })
            .evaluateAll(all => all.map(el => el.ariaLabel.slice(8)))
        : isList
          ? page
              .getByRole("button", { name: /^Move/ })
              .evaluateAll(all => all.map(el => el.ariaLabel.slice(5)))
          : isColumns
            ? heads(page)
            : page
                .locator("tr[data-row-id]")
                .evaluateAll(all => all.map(el => el.dataset.rowId))
    const id = isMenu ? "Name" : isColumns ? "name" : "2"
    const top = () => page.evaluate(() => scrollY)
    // The page's own scroll by key, where there is room for it.
    const scrolls = async when => {
      if (isColumns || isMenu || query.includes("scroll")) return
      const before = await top()
      // More than once: WebKit does nothing with one right after it has loaded.
      await expect(async () => {
        await page.keyboard.press("ArrowDown")
        await page.waitForTimeout(300)
        assert.ok((await top()) > before, `${when}: the page scrolls`)
      }).toPass({ timeout: 5000 })
    }
    await handle.focus()
    // The menu goes up, over what the page keeps free.
    if (isMenu)
      await handle.evaluate(el =>
        scrollBy(0, el.getBoundingClientRect().top - 100),
      )
    await page.waitForTimeout(200)
    await scrolls("before")
    // Two of them, and the row is out of view: the drag would scroll back to it.
    await handle.evaluate(el => el.scrollIntoView({ block: "nearest" }))
    await page.waitForTimeout(200)
    for (const gap of [0, 30, 300]) {
      const from = (await order()).indexOf(id)
      const before = await top()
      const press = async key => {
        await page.keyboard.press(key)
        await page.waitForTimeout(gap)
      }
      await press("Space")
      await press(forth)
      await expect(dragged(page)).toHaveCount(1)
      // The same rows and columns, as new ones: the drag goes on.
      await page.evaluate(() => window.reload())
      await press(forth)
      await page.evaluate(() => window.reload())
      await press(back)
      await page.waitForTimeout(400)
      assert.equal(await top(), before, `the page scrolled, ${gap}ms`)
      await expect(dragged(page)).toHaveCount(1)
      const box = await dragged(page).boundingBox()
      assert.ok(box.y >= 0 && box.y < 700, "it is in view")
      await page.keyboard.press("Space")
      await expect(dragged(page)).toHaveCount(0)
      assert.equal((await order()).indexOf(id), from + 1, `place, ${gap}ms`)
      await page.waitForTimeout(400)
      // Back, for the next one.
      await page.keyboard.press("Space")
      await expect(dragged(page)).toHaveCount(1)
      await page.waitForTimeout(100)
      await page.keyboard.press(back)
      await page.waitForTimeout(400)
      await page.keyboard.press("Space")
      await expect(dragged(page)).toHaveCount(0)
      assert.equal((await order()).indexOf(id), from, `back, ${gap}ms`)
      await page.waitForTimeout(400)
    }
    if (query.includes("scroll")) {
      await page.keyboard.press("Space")
      // Fast: none is left out.
      for (let i = 0; i < 9; i++) await page.keyboard.press(forth)
      await page.waitForTimeout(300)
      const place = await dragged(page).boundingBox()
      const view = await page.locator("[data-scroll]").boundingBox()
      assert.ok(
        place.y >= view.y - 1 &&
          place.y + place.height <= view.y + view.height + 1,
        "the box scrolls along",
      )
      await page.keyboard.press("Space")
      await expect(dragged(page)).toHaveCount(0)
      assert.equal((await order()).indexOf(id), 10)
    }
    await scrolls("after")
  },

  async "a column goes away in the view menu"(page) {
    for (const how of ["mouse", "keyboard"]) {
      await page.getByRole("combobox", { name: "Toggle columns" }).click()
      const grip = page.getByRole("button", { name: "Reorder City" })
      if (how === "mouse") await press(page, grip, -30, "y")
      else {
        await grip.focus()
        await page.keyboard.press("Space")
        await expect(dragged(page)).toHaveCount(1)
        await page.keyboard.press("ArrowUp")
      }
      await expect(dragged(page)).toHaveCount(1)
      await page.evaluate(() => window.without("city"))
      if (how === "mouse") await page.mouse.up()
      await expect(dragged(page)).toHaveCount(0)
      await expect(page.locator("[data-dnd-placeholder]")).toHaveCount(0)
      assert.deepEqual(await page.evaluate(() => window.order()), [], how)
      await page.keyboard.press("Escape")
      await expect(page.getByRole("dialog")).toHaveCount(0)
      const scrolled = await page.evaluate(() => {
        const root = document.documentElement
        root.scrollTop = 500
        const top = root.scrollTop
        root.scrollTop = 0
        return [Object.hasOwn(root, "scrollTop"), top]
      })
      assert.deepEqual(scrolled, [false, 500], "the page scrolls")
      await page.evaluate(() => window.reset())
    }
  },
}

const outDir = mkdtempSync(join(tmpdir(), "niko-table-drag-"))
const config = {
  configFile: false,
  root: resolve(import.meta.dirname, "../registry-svelte/drag"),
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
  server = await preview({ ...config, preview: { port: await freePort() } })
  const url = server.resolvedUrls.local[0]
  for (const name of names) {
    const browser = await playwright[name].launch()
    try {
      for (const [what, query] of [
        ["controls in a header", ""],
        ["a column goes away", ""],
        ["a row goes away", "?rows"],
        ["a row goes away", "?long"],
        ["a drop after the wheel", "?long"],
        ["a drop after the wheel", "?box"],
        ["a drop after the wheel", "?wide"],
        ["a drop outside", "?long"],
        ["a drop outside", "?box"],
        ["a drop outside", "?wide"],
        ["a drop outside", "?list&scroll&count=100"],
        ["arrow keys", "?list"],
        ["arrow keys", "?list&scroll&count=20"],
        ["arrow keys", "?menu"],
        ["arrow keys", "?rows"],
        ["arrow keys", ""],
        ["a column goes away in the view menu", ""],
      ]) {
        if (only && !what.includes(only)) continue
        const page = await browser.newPage()
        const errors = []
        page.on("pageerror", error => {
          if (!error.message.includes("ResizeObserver loop"))
            errors.push(error.message)
        })
        try {
          await page.goto(url + query)
          await page.locator("tbody tr[data-row-id]").first().waitFor()
          // After dnd-kit has found the handles.
          await page.locator("[role=status]").first().waitFor({
            state: "attached",
          })
          await checks[what](page, query)
          assert.deepEqual(errors, [])
          console.log(`pass  ${name}, ${what} ${query}`)
        } catch (error) {
          failed = true
          console.log(`FAIL  ${name}, ${what} ${query}: ${error.message}`)
        }
        await page.close()
      }
    } finally {
      await browser.close()
    }
  }
} finally {
  await server?.close()
  rmSync(outDir, { recursive: true, force: true })
}
process.exit(failed ? 1 : 0)
