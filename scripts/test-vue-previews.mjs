#!/usr/bin/env node
/**
 * The Vue pages in a real browser: what test-previews.mjs and test-a11y.mjs do
 * for the React bases. Headless Chromium opens every docs page with a
 * `<VuePreview>` in the built site, at desktop and at phone width:
 *
 * - the table shows rows in the server's HTML, and becomes interactive;
 * - every popup opens by mouse and by keyboard, sits by its trigger, closes on
 *   Escape and gives focus back to its trigger;
 * - search, sort, paging, filters, row selection, the CSV file, a side panel and
 *   the AI prompt (with a fake model) do what they say, and so do open rows,
 *   groups, row menus, editing, loading more and column widths;
 * - Niko Grid: typing, paste, fill, undo, each kind of cell, saving, checks;
 * - rows, headers and the rows of the sort, filter and view menus move by mouse,
 *   touch and keyboard;
 * - popups and checkboxes pass `checkPattern` (WAI-ARIA roles, names, keys);
 * - the page does not scroll sideways and logs no error or warning.
 *
 * Every Vue block is opened by itself (`/view/vue/<name>`) and gets the same
 * checks, plus its own from test-vue-blocks.mjs. On its page the preview, the
 * code, the install command and the React | Vue switch work.
 *
 * The demo of the Vue home page also changes its rows, filters and tab.
 *
 * And React pages load no Vue code.
 *
 * Usage: pnpm build, then `node scripts/test-vue-previews.mjs`, or with
 *   --url http://localhost:4321 [--only <text>]
 *     [--browser firefox|webkit]
 */
import assert from "node:assert/strict"
import { readdirSync, realpathSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"
import { chromium, firefox, webkit } from "playwright"
import { expect } from "playwright/test"
import { bundle, commandInPopover } from "./test-a11y.mjs"
import { BLOCKS } from "./test-vue-blocks.mjs"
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
  ...readdirSync("src/content/docs/vue/examples")
    .filter(file => file !== "index.mdx")
    .map(file => EXAMPLES + file.replace(".mdx", "")),
]

const VIEW = "/view/vue/"
const blocks = readdirSync("src/registry/vue/blocks")

const rowsOf = root =>
  root.locator("tbody tr:not([aria-hidden]):not(:has([data-slot=skeleton]))")
const popupOf = page => page.locator(POPUP).filter({ visible: true })

/** What each demo has, so a check that finds nothing fails. */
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
  "row-expansion": ["sort", "search", "expand"],
  "tree-table": ["sort", "search", "tree", "reset"],
  grouping: ["search", "group"],
  "row-context-menu": ["row-menu"],
  "inline-edit": ["sort", "edit"],
  "infinite-scroll-table": ["search", "load-more", "product"],
  "infinite-scroll-virtualized-table": ["search", "expand", "near-end"],
  "virtualization-table": ["paging", "sort", "search", "expand", "virtual"],
  "row-dnd": ["row-drag"],
  "column-dnd": ["search", "column-drag"],
  "column-pinning": ["search", "pin"],
  "column-resize": ["search", "resize"],
  faceted: ["paging", "sort", "search", "facet", "slider", "date", "reset"],
  advanced: ["paging", "sort", "search", "slider", "sort-menu", "filter-menu"],
  "advanced-inline": ["paging", "sort", "search", "slider", "inline"],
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
  aside: ["paging", "sort", "search", "aside"],
  "grid-basic": ["grid"],
  "grid-cell-types": ["grid-cells"],
  "grid-all-features": ["grid-all"],
  "grid-dynamic-columns": ["grid-columns", "grid-columns-drag"],
  "grid-save": ["grid-save"],
  "grid-server-side-state": ["grid-server"],
  "grid-validation": ["grid-validation"],
  "filter-prompt": [
    "prompt",
    "paging",
    "sort",
    "search",
    "slider",
    "sort-menu",
    "filter-menu",
  ],
}

/**
 * A stand-in for the browser's own AI, which needs a download first. The real
 * ones are gigabytes: `MODEL_HOSTS` must never be asked for one.
 */
export const MODEL_HOSTS = /huggingface|hf\.co|mlc-ai|githubusercontent/
export function fakeModel() {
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

/** A server's table is not waiting for an answer. */
async function isLoaded(root) {
  await root.page().waitForTimeout(50)
  await expect(
    root.getByText(/^(Fetching\.\.\.|Executing\.\.\.|Searching)$/),
  ).toHaveCount(0)
}

/** Scrolls to the end for the next page. Returns how many rows are loaded then. */
async function loadNext(root, size) {
  const loading = root.getByText("Loading more products")
  const loaded = async () =>
    Number(/Loaded (\d+) of/.exec(await root.innerText())?.[1])
  await expect.poll(loaded, { timeout: WAIT }).toBeGreaterThan(0)
  // A search before this makes the list short, and that can load a page too.
  await expect(loading).toHaveCount(0)
  const before = await loaded()
  // Through the rows, as a person does: a jump from a list that was short a
  // moment ago is no arrival at the end.
  await root.locator("[data-slot=table-container]").evaluate(async el => {
    el.scrollTo(0, 1)
    await new Promise(done => setTimeout(done, 100))
    el.scrollTo(0, el.scrollHeight)
  })
  await loading.waitFor({ timeout: WAIT })
  await expect(loading).toHaveCount(0)
  assert.equal(await loaded(), before + size)
  return before + size
}

/** Every button that opens something. */
async function exercisePopups(page, root, script) {
  const triggers = root.locator("button[aria-haspopup], button[role=combobox]")
  const count = await triggers.count()
  for (let i = 0; i < count; i++) {
    // Rows that arrive during a click can make a column wider and move its button.
    await isLoaded(root)
    // This very button: an action may move its row, and `nth` would follow.
    const trigger = await triggers.nth(i).elementHandle()
    const name = await trigger.evaluate(
      el => el.getAttribute("aria-label") ?? el.textContent.trim(),
    )
    await page.evaluate(sel => {
      window.__prePopups = new Set(document.querySelectorAll(sel))
    }, POPUP)
    // To the middle: at the edge a pinned column may lie over it.
    await trigger.evaluate(el =>
      el.scrollIntoView({ block: "center", inline: "center" }),
    )
    for (const how of ["click", "Enter"]) {
      if (how === "click") await trigger.click({ timeout: WAIT })
      else await trigger.press("Enter")
      await popupOf(page)
        .first()
        .waitFor({ timeout: WAIT })
        .catch(() => assert.fail(`"${name}" did not open by ${how}`))
      if (how === "click") {
        // A dialog is in the middle of the page, not at its button.
        if (!(await page.locator("[data-slot=dialog-content]").count()))
          await checkAnchored(page, trigger, name)
        // The check runs the first choice. "Hide Column" takes this button away.
        const hides = popupOf(page)
          .getByRole("menuitem")
          .first()
          .filter({ hasText: "Hide Column" })
        if (script && !(await hides.count())) await checkAria(page, name)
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
        .waitForFunction(el => document.activeElement === el, trigger, {
          timeout: WAIT,
        })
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
    // Nothing to move to: a menu of which every item is off.
    if (
      popup.matches(
        "[role=menu]:not(:has([role^=menuitem]:not([data-disabled])))",
      )
    )
      return
    const pattern = popup.matches("[role=menu]")
      ? "menu"
      : popup.matches("[role=listbox]")
        ? "listbox"
        : popup.querySelector("[role=listbox]")
          ? "combobox"
          : "dialog"
    // No list: a calendar, a slider or a form. `checkPattern` knows modal
    // dialogs only, so look for controls without a name.
    if (pattern === "dialog") {
      const unnamed = [
        ...popup.querySelectorAll("button, input, [role=slider]"),
      ]
        .filter(el => el.checkVisibility() && !el.closest("[aria-hidden=true]"))
        .filter(
          el =>
            !el.getAttribute("aria-label") &&
            !el.labels?.length &&
            (el.matches("input, [role=combobox], [role=slider]") ||
              !el.textContent.trim()),
        )
      return unnamed.length
        ? `dialog: no name on ${unnamed.map(el => el.outerHTML.slice(0, 120))}`
        : undefined
    }
    try {
      await window.__a11y.checkPattern(popup, pattern)
    } catch (error) {
      return `${pattern}: ${error.message ?? error}`
    }
  }, POPUP)
  const problems = problem?.split("\n").filter(line => line.startsWith("- "))
  const { expect: allowed } = commandInPopover
  // A filter in a column's one menu, as in React: a list inside a menu.
  if (
    name === "Column Actions" &&
    problem?.startsWith("menu") &&
    problems.every(
      line =>
        line.includes("inside a menu, which owns only") ||
        /focus went to input(#\S+)?\[role=combobox\]/.test(line),
    )
  )
    return
  const isByDesign =
    problem?.startsWith("combobox") &&
    problems.length === allowed.length &&
    allowed.every(want => problems.some(line => line.includes(want)))
  // An item that opens a panel gives it the focus, not the menu's button.
  const isPanelOpen =
    problems?.length === 1 &&
    problems[0].includes("focus should return here") &&
    (await page.locator("[data-slot=sheet-content]").count()) > 0
  if (problem && !isByDesign && !isPanelOpen)
    throw new Error(`"${name}" ${problem}`)
}

/** Use each feature the demo has, and look at the rows. */
async function exerciseFeatures(page, root, features, script) {
  const rows = rowsOf(root)
  const first = () => rows.first().innerText()
  const box = () => root.locator("[data-slot=table-container]")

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
    const button = root
      .locator("thead")
      .getByRole("button", { name: /^sort/i })
      .first()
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
      // Again and again: a server may take a moment.
      await expect(async () => {
        const values = await shown()
        assert.ok(new Set(values).size > 1 || values.length < 2)
        // Databases put "(33)" before "(4)", TanStack Table after it.
        const isSorted = numeric =>
          values.every(
            (value, i) =>
              !i ||
              sign * values[i - 1].localeCompare(value, "en", { numeric }) <= 0,
          )
        assert.ok(isSorted(true) || isSorted(false), values.join())
      }).toPass({ timeout: WAIT })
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
    const reset = root.getByRole("button", { name: "Reset", exact: true })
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

  if (features.includes("expand")) {
    const open = root.getByRole("button", { name: /^Details of/ }).first()
    const details = root.getByText(/^(Order Items|Product Details)$/)
    await open.click()
    await details.waitFor({ timeout: WAIT })
    assert.equal(await open.getAttribute("aria-expanded"), "true")
    await open.press("Enter")
    await details.waitFor({ state: "detached", timeout: WAIT })
  }

  if (features.includes("tree")) {
    await root.getByRole("button", { name: "Collapse All" }).click()
    await expect(root.locator("tbody [aria-expanded=true]")).toHaveCount(0)
    const top = await rows.count()
    await root
      .getByRole("button", { name: /^Open / })
      .first()
      .click()
    await expect.poll(() => rows.count()).toBeGreaterThan(top)
    // Picking a project picks what is under it.
    await rows.first().getByRole("checkbox").click()
    await expect(rows.nth(1).getByRole("checkbox")).toBeChecked()
    await rows.nth(1).getByRole("checkbox").click()
    await expect(rows.first().getByRole("checkbox")).not.toBeChecked()
    const name = await first()
    await rows.first().getByRole("checkbox").click()
    await root.getByRole("button", { name: "Delete Selected" }).click()
    await expect.poll(first).not.toBe(name)
  }

  if (features.includes("group")) {
    const groups = root.locator("tr[data-row-type=grouped]")
    const all = await rows.count()
    await root.getByRole("button", { name: "Collapse All" }).click()
    await expect(rows).toHaveCount(await groups.count())
    // A click anywhere on a group's row opens it.
    await groups.first().click({ position: { x: 5, y: 5 } })
    await expect.poll(() => rows.count()).toBeGreaterThan(await groups.count())
    await root.getByRole("button", { name: "Expand All" }).click()
    await expect(rows).toHaveCount(all)
  }

  if (features.includes("row-menu")) {
    const row = rows.nth(1)
    const item = page.getByRole("menuitem", { name: "View profile" })
    await row.click({ button: "right" })
    await item.click({ timeout: WAIT })
    await root.getByText("Viewing Jordan Lee").waitFor({ timeout: WAIT })
    await item.waitFor({ state: "detached", timeout: WAIT })
    await rows.first().getByRole("button").click()
    await page.getByRole("menuitem", { name: "Remove player" }).click()
    await root.getByText("Removed Alex Morgan").waitFor({ timeout: WAIT })
  }

  if (features.includes("edit")) {
    const edit = rows.first().getByRole("button", { name: /^Edit / })
    await edit.click()
    const name = root.getByRole("textbox", { name: "Name", exact: true })
    await expect(name).toBeFocused()
    await name.fill("")
    await name.press("Enter")
    await root.getByText("Name is required").waitFor({ timeout: WAIT })
    await name.fill("A new name")
    await expect(name).toBeFocused()
    await name.press("Enter")
    await name.waitFor({ state: "detached", timeout: WAIT })
    await root.getByText("A new name").waitFor({ timeout: WAIT })
  }

  if (features.includes("load-more")) {
    await expect(rows).toHaveCount(await loadNext(root, 20))
  }

  if (features.includes("near-end")) {
    await loadNext(root, 100)
    assert.ok((await rows.count()) < 60, "too many rows on the page")
  }

  if (features.includes("virtual")) {
    const box = root.locator("[data-slot=table-container]")
    const widths = () =>
      root
        .locator("th")
        .evaluateAll(all => all.map(el => el.getBoundingClientRect().width))
    const before = await widths()
    assert.ok((await rows.count()) < 60, "too many rows on the page")
    // Twice: the rows it finds there may be taller than it thought.
    for (let i = 0; i < 2; i++) {
      await box.evaluate(el => el.scrollTo(0, el.scrollHeight))
      await page.waitForTimeout(300)
    }
    const last = root.locator("[data-row-index='99']")
    await last.waitFor({ timeout: WAIT })
    const [edge, row] = [await box.boundingBox(), await last.boundingBox()]
    assert.ok(row.y + row.height <= edge.y + edge.height, "the last row is cut")
    assert.deepEqual(await widths(), before, "the columns moved")
    await box.evaluate(el => el.scrollTo(0, 0))
    await root.locator("[data-row-index='0']").waitFor({ timeout: WAIT })
    // Rows that get shorter make room for more. Drawn too early, those give
    // "ResizeObserver loop completed", which Chromium tells the page only.
    await page.waitForTimeout(300) // fewer rows are drawn during a jump
    await page.evaluate(() => {
      window.loopErrors = []
      window.addEventListener("error", ({ message }) =>
        window.loopErrors.push(message),
      )
    })
    const drawn = await rows.count()
    const tall = await page.addStyleTag({
      content: "tr[data-row-index] > td { height: 120px }",
    })
    await expect.poll(() => rows.count()).toBeLessThan(drawn)
    await tall.evaluate(style => style.remove())
    await expect.poll(() => rows.count()).toBe(drawn)
    assert.deepEqual(await page.evaluate(() => window.loopErrors), [])
  }

  if (features.includes("product")) {
    await box().evaluate(el => el.scrollTo(0, 0))
    const open = root.getByRole("button", { name: /^Details of/ }).first()
    await open.press("Enter")
    await root.getByText("Product Details").waitFor({ timeout: WAIT })
    await open.press("Enter")
  }

  if (features.includes("pin")) {
    const cell = id => root.locator(`tbody tr:first-child [data-col-id=${id}]`)
    const left = id => cell(id).evaluate(el => el.getBoundingClientRect().x)
    const header = root.locator("th[data-col-id=customer]")
    await header.scrollIntoViewIfNeeded()
    await header.getByRole("button").click()
    await page.getByRole("menuitem", { name: "Pin to Left" }).click()
    const box = root.locator("[data-slot=table-container]")
    const at = [await left("id"), await left("customer")]
    await box.evaluate(el => el.scrollTo(300, 0))
    assert.deepEqual([await left("id"), await left("customer")], at)
    assert.ok(at[1] > at[0])
  }

  if (features.includes("resize")) await exerciseResize(page, root)
  for (const name of features)
    if (name.startsWith("grid")) await exerciseGrid(page, root, name)

  if (features.includes("row-drag")) {
    for (const demo of await page.locator(PREVIEWS).all()) {
      await demo.locator("thead").scrollIntoViewIfNeeded()
      await exerciseDrag(
        page,
        demo.getByRole("button", { name: "Drag to reorder" }),
        () =>
          idsOf(
            demo.locator("tbody tr[data-row-id]:not([data-dnd-placeholder])"),
            "rowId",
          ),
      )
    }
  }

  if (features.includes("column-drag")) {
    for (const demo of await page.locator(PREVIEWS).all()) {
      const heads = demo.locator("thead th:not([data-dnd-placeholder])")
      const order = () => idsOf(heads, "colId")
      await heads.first().scrollIntoViewIfNeeded()
      await exerciseDrag(page, heads, order, "x")
      const cells = demo.locator("tbody tr[data-row-id]").first().locator("td")
      assert.deepEqual(await idsOf(cells, "colId"), await order())

      const start = await order()
      await demo.getByRole("combobox", { name: "Toggle columns" }).click()
      const menu = page.getByRole("dialog")
      const options = menu.getByRole("option")
      await exerciseDrag(
        page,
        menu.getByRole("button", { name: /^Reorder/ }),
        () => options.allInnerTexts(),
      )
      assert.notDeepEqual(await order(), start, "the menu moved no column")
      await menu.getByRole("combobox").fill("sta")
      await expect(options).toHaveCount(1)
      await expect(menu.getByRole("button", { name: /^Reorder/ })).toHaveCount(
        1,
      )
      await menu.getByRole("button", { name: "Reset to defaults" }).click()
      await page.keyboard.press("Escape")
      await menu.waitFor({ state: "detached", timeout: WAIT })
      assert.deepEqual((await order()).slice(0, 2), ["id", "name"])
    }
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

/** Niko Grid: each of its pages has its own part of it. */
async function exerciseGrid(page, root, feature) {
  const cell = (row, column, scope = root) =>
    scope
      .locator("tbody tr:not([aria-hidden])")
      .nth(row)
      .locator(`[data-cell-column="${column}"]`)
  const press = key => page.keyboard.press(key)
  /** As Excel and Google Sheets put it on the clipboard. */
  const paste = text =>
    page.evaluate(text => {
      // Not a ClipboardEvent: Firefox empties one that a script made.
      const event = new Event("paste", { bubbles: true, cancelable: true })
      Object.assign(event, { clipboardData: { getData: () => text } })
      document.activeElement.dispatchEvent(event)
    }, text)
  const shows = (row, column, text) =>
    expect(cell(row, column)).toContainText(text)
  /** Another demo on the page, opened if it is in a closed box. */
  const demo = async name => {
    const box = page.locator(
      `[data-vue-preview=${name}], [data-svelte-preview=${name}]`,
    )
    const details = page.locator("details", { has: box })
    if (await details.count()) await details.locator("summary").first().click()
    await box.scrollIntoViewIfNeeded()
    await box.locator("[data-cell-column]").first().waitFor({ timeout: WAIT })
    return box
  }

  if (feature === "grid") {
    // Click, type, Enter: saved, and one cell down. Then undo.
    await cell(0, "task").click()
    await page.keyboard.type("New text")
    await press("Enter")
    await shows(0, "task", "New text")
    await expect(
      cell(1, "task").locator("[data-grid-outline=active]"),
    ).toBeVisible()
    await press("ControlOrMeta+z")
    await shows(0, "task", "Draft proposal")
    // Escape saves nothing.
    await cell(0, "task").click()
    await press("Enter")
    await page.keyboard.type(" and more")
    await press("Escape")
    await shows(0, "task", "Draft proposal")

    await paste("A\tB\nC\tD")
    await shows(1, "assignee", "D")
    await press("ControlOrMeta+z")
    await shows(1, "assignee", "Noah")

    // Fill the first cell down over the two below it.
    await cell(0, "status").click()
    const from = await cell(0, "status").boundingBox()
    const to = await cell(2, "status").boundingBox()
    await page.mouse.move(from.x + from.width - 3, from.y + from.height - 3)
    await page.mouse.down()
    await page.mouse.move(to.x + 20, to.y + to.height / 2, { steps: 5 })
    await page.mouse.up()
    await shows(2, "status", "In progress")
    await press("ControlOrMeta+z")
    await shows(2, "status", "Todo")

    // The right-click menu is for the selected cells.
    await cell(0, "task").click()
    await cell(1, "assignee").click({ modifiers: ["Shift"] })
    await cell(1, "task").click({ button: "right" })
    await page.getByRole("menuitem", { name: /^Clear/ }).click()
    await expect(cell(1, "assignee")).not.toContainText("Noah")
    await expect(page.getByRole("menu")).toHaveCount(0)

    const state = await demo("grid-basic-state")
    await cell(0, "task", state).click()
    await state.getByText("r1 / task").first().waitFor({ timeout: WAIT })
    await state.getByRole("button", { name: "Add 3 rows" }).click()
    await state.getByRole("button", { name: "Reset All State" }).click()
    await expect(state.getByText("r1 / task")).toHaveCount(0)
  }

  if (feature === "grid-cells") {
    // One cell of each kind that opens something, by keyboard.
    const opens = root.locator("tbody tr:not([aria-hidden])").first()
    const columns = await opens
      .locator("[data-cell-column]")
      .evaluateAll(all => all.map(el => el.dataset.cellColumn))
    let popups = 0
    for (const column of columns) {
      await cell(0, column).scrollIntoViewIfNeeded()
      if (await cell(0, column).getByRole("checkbox").count()) {
        const box = cell(0, column).getByRole("checkbox")
        const was = await box.isChecked()
        await box.click()
        await expect(box).toBeChecked({ checked: !was })
        continue
      }
      await cell(0, column).click()
      await press("Enter")
      const popup = page.locator("[data-grid-cell-editor]")
      const input = cell(0, column).locator("input")
      await expect(popup.or(input).first()).toBeVisible()
      popups += await popup.filter({ visible: true }).count()
      await press("Escape")
      await expect(input).toHaveCount(0)
      await expect(popup.filter({ visible: true })).toHaveCount(0)
    }
    assert.ok(popups >= 2, "no calendar or list opened")

    const colors = await demo("grid-portaled-cell")
    await cell(0, "color", colors).dblclick()
    await page.getByRole("button", { name: "Pink" }).click()
    await expect(cell(0, "color", colors)).toContainText("Pink")
  }

  if (feature === "grid-all") {
    const box = root.locator("[data-slot=table-container]")
    // The menus above were used: start over.
    await root.getByRole("button", { name: "Reset All State" }).click()
    await expect(cell(1, "firstName")).toContainText("Olivia")
    await root.getByPlaceholder("Search rows...").fill("bailey")
    await expect(cell(1, "firstName")).toContainText("Bailey")
    await root.getByPlaceholder("Search rows...").fill("")
    await expect(cell(1, "firstName")).toContainText("Olivia")

    // Beside the checkbox, which is over its middle.
    await root
      .getByRole("button", { name: "Select row 1", exact: true })
      .click({ position: { x: 58, y: 5 } })
    await expect(root.getByText(/Count/).first()).toBeVisible()
    await root.getByRole("button", { name: "1M rows" }).click()
    await expect(root.getByText(/built 1,000,000 rows/)).toBeVisible({
      timeout: 30_000,
    })
    await box.evaluate(el => el.scrollTo(0, el.scrollHeight))
    await root
      .getByRole("button", { name: "Select row 1000000", exact: true })
      .waitFor({ timeout: WAIT })
    assert.ok((await rowsOf(root).count()) < 60, "too many rows on the page")
    await root.getByRole("button", { name: "500 rows" }).click()
    await root
      .getByRole("button", { name: "Select row 1", exact: true })
      .waitFor({ timeout: WAIT })
    // `f` and `s` open menus, but in a cell they are text.
    await cell(0, "firstName").click()
    await page.keyboard.type("fs")
    await press("Enter")
    await shows(0, "firstName", "fs")
    // `?` opens the keys.
    await cell(0, "firstName").click()
    await press("?")
    await page.getByRole("dialog").waitFor({ timeout: WAIT })
    await press("Escape")
    await page.getByRole("dialog").waitFor({ state: "detached", timeout: WAIT })
  }

  if (feature === "grid-columns") {
    const headers = root.locator("thead th")
    const count = await headers.count()
    await root.getByRole("button", { name: "Add column" }).click()
    const name = page.getByRole("dialog").getByRole("textbox")
    await expect(name).toBeFocused()
    await name.fill("Notes")
    await press("Enter")
    await expect(headers).toHaveCount(count + 1)
    await expect(headers.last()).toContainText("Notes")
    // From the header's menu the dialog keeps focus too.
    await headers.last().getByRole("button").last().click()
    await page.getByRole("menuitem", { name: /^Rename/ }).click()
    await expect(name).toBeFocused()
    await page.waitForTimeout(300)
    await expect(name).toBeFocused()
    await name.fill("Remarks")
    await press("Enter")
    await expect(headers.last()).toContainText("Remarks")
    await headers.last().getByRole("button").last().click()
    await page.getByRole("menuitem", { name: /^Delete/ }).click()
    await expect(headers).toHaveCount(count)
  }

  if (feature === "grid-columns-drag") {
    const headers = root.locator("thead th")
    // The columns move with their names in the view menu.
    const names = () => headers.allInnerTexts()
    const before = await names()
    await root.getByRole("combobox", { name: "Toggle columns" }).click()
    const menu = page.getByRole("dialog")
    await exerciseDrag(
      page,
      menu.getByRole("button", { name: /^Reorder/ }),
      () => menu.getByRole("option").allInnerTexts(),
    )
    assert.notDeepEqual(await names(), before, "the menu moved no column")
    await press("Escape")
    await menu.waitFor({ state: "detached", timeout: WAIT })
  }

  if (feature === "grid-save") {
    const save = root.getByRole("button", { name: /^Save/ })
    await expect(save).toBeDisabled()
    await cell(0, "role").click()
    await page.keyboard.type("Owner")
    await press("Enter")
    await save.click()
    await expect(root.getByText(/1 updated/)).toBeVisible()
    await expect(save).toBeDisabled()
  }

  if (feature === "grid-server") {
    const box = root.locator("[data-slot=table-container]")
    await root.getByText("50 of 400 rows loaded").waitFor({ timeout: WAIT })
    await cell(0, "name").click()
    await page.keyboard.type("Edited")
    await press("Enter")
    await box.evaluate(el => el.scrollTo(0, el.scrollHeight))
    await root.getByText("100 of 400 rows loaded").waitFor({ timeout: WAIT })
    // The page that came in left the edit alone.
    await expect(root.getByText("1 unsaved row")).toBeVisible()
    await root.getByRole("button", { name: "Save" }).click()
    await expect(root.getByText("Saved 1 change to the server")).toBeVisible()
    await expect(root.getByText("All changes saved")).toBeVisible()
    await box.evaluate(el => el.scrollTo(0, 0))
    await shows(0, "name", "Edited")
    // The view stays at the new row, at the end, so every page loads. The row
    // must still be there after the last one.
    await root.getByRole("button", { name: "Add row" }).click()
    await root.getByText("401 of 400 rows loaded").waitFor({ timeout: 15_000 })
  }

  if (feature === "grid-validation") {
    await expect(root.getByText(/2\s+rows need/)).toBeVisible()
    await cell(1, "date").click()
    await paste("2026-08-01")
    await expect(root.getByText(/1\s+row needs/)).toBeVisible()
    // The rule between two cells.
    await cell(2, "end").click()
    await page.keyboard.type("21:00")
    await press("Enter")
    await expect(root.getByText("All rows valid")).toBeVisible()
  }
}

/** The three demos on the resizing page. */
async function exerciseResize(page, root) {
  const widthOf = (scope, id) =>
    scope
      .locator(`th[data-col-id=${id}]`)
      .evaluate(el => Math.round(el.getBoundingClientRect().width))
  const handleOf = (scope, id) =>
    scope.locator(`th[data-col-id=${id}] [role=separator]`)

  await handleOf(root, "id").scrollIntoViewIfNeeded()
  // The first column fills, so drag the next.
  const { x, y, height } = await handleOf(root, "customer").boundingBox()
  const before = await widthOf(root, "customer")
  await page.mouse.move(x + 4, y + height / 2)
  await page.mouse.down()
  await page.mouse.move(x + 24, y + height / 2, { steps: 4 })
  await root
    .locator("[data-slot=column-resize-preview]")
    .waitFor({ timeout: WAIT })
  assert.equal(await widthOf(root, "customer"), before)
  await page.mouse.up()
  await expect.poll(() => widthOf(root, "customer")).toBe(before + 20)
  await handleOf(root, "customer").press("ArrowRight")
  await expect.poll(() => widthOf(root, "customer")).toBe(before + 28)
  await handleOf(root, "customer").dblclick()
  await expect.poll(() => widthOf(root, "customer")).not.toBe(before + 28)

  const demo = name =>
    page.locator(`[data-vue-preview=${name}], [data-svelte-preview=${name}]`)
  const fitted = demo("column-resize-autofit")
  await fitted.scrollIntoViewIfNeeded()
  if (page.viewportSize().width === DESKTOP.width) {
    await expect.poll(() => widthOf(fitted, "wins")).toBeGreaterThan(80)
  }

  const saved = demo("column-resize-persisted")
  await saved.scrollIntoViewIfNeeded()
  await handleOf(saved, "customer").press("ArrowRight")
  const width = await widthOf(saved, "customer")
  await page.reload()
  await saved.getByText("1 saved").waitFor({ timeout: WAIT })
  assert.equal(await widthOf(saved, "customer"), width)
  await saved.getByRole("button", { name: "Reset widths" }).click()
  await saved.getByText("1 saved").waitFor({ state: "detached", timeout: WAIT })
}

/** Order of the rows of a sort or filter menu, by the text of their first button. */
const orderOf = list =>
  list
    .getByRole("listitem")
    .evaluateAll(items =>
      items.map(
        item => item.querySelector("button[aria-haspopup=dialog]").textContent,
      ),
    )

/** Every preview on a page: Svelte's pages use this file too. */
const PREVIEWS = "[data-vue-preview], [data-svelte-preview]"

/**
 * What browsers say by themselves: there is no GPU here; the page draws only
 * the rows in view (Firefox); the page took a few seconds to load (WebKit).
 */
const BROWSER_NOTICE =
  /^No available adapters\.$|WebGPU is disabled|scroll-linked positioning effect|was preloaded using link preload/

const idsOf = (elements, key) =>
  elements.evaluateAll((all, key) => all.map(el => el.dataset[key]), key)

/** The first one goes to the second place, in every way there is. */
async function exerciseDrag(page, handles, order, axis = "y") {
  const [back, forth] =
    axis === "y" ? ["ArrowUp", "ArrowDown"] : ["ArrowLeft", "ArrowRight"]
  const centre = async i => {
    const box = await handles.nth(i).boundingBox()
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }
  // Only Chromium can be told to touch.
  const canTouch = page.context().browser().browserType() === chromium
  const touch = canTouch && (await page.context().newCDPSession(page))
  const finger = (type, point) =>
    touch.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: point ? [point] : [],
    })
  const steps = async move => {
    const [from, to] = [await centre(0), await centre(1)]
    for (let i = 1; i <= 10; i++) {
      await move({
        ...from,
        [axis]: from[axis] + ((to[axis] - from[axis] + 6) * i) / 10,
      })
      await page.waitForTimeout(30)
    }
  }
  /** Until the page shows it: a key pressed before that does nothing. */
  const isDragging = on =>
    page
      .locator("[data-dnd-dragging]")
      .first()
      .waitFor({ state: on ? "attached" : "detached", timeout: WAIT })
  const byKeys = async (arrow, end) => {
    const top = await page.evaluate(() => scrollY)
    await page.keyboard.press("Space")
    await isDragging(true)
    assert.equal(await page.evaluate(() => scrollY), top, "the page jumped")
    await page.keyboard.press(arrow)
    await page.waitForTimeout(300)
    assert.equal(await page.evaluate(() => scrollY), top, "the page jumped")
    await page.keyboard.press(end)
    await isDragging(false)
  }
  const drags = {
    async mouse() {
      const { x, y } = await centre(0)
      await page.mouse.move(x, y)
      await page.mouse.down()
      await steps(point => page.mouse.move(point.x, point.y))
      await page.mouse.up()
    },
    async touch() {
      if (!canTouch) return drags.mouse()
      await finger("touchStart", await centre(0))
      // A finger has to rest first, or it scrolls.
      await page.waitForTimeout(400)
      await steps(point => finger("touchMove", point))
      await finger("touchEnd")
    },
    async keyboard() {
      await handles.first().focus()
      await byKeys(forth, "Space")
    },
  }
  // To the middle: near an edge of the window the page scrolls during a drag, as
  // it should, and then the rows are not where these steps go.
  // `scrollIntoView` does not scroll the page for a menu, which follows its
  // button: `scrollBy` does. Until it stays there: a menu can flip to the other
  // side of its button.
  await handles
    .first()
    .evaluate(el => el.scrollIntoView({ block: "center", inline: "nearest" }))
  await expect
    .poll(
      () =>
        handles.first().evaluate(async el => {
          const box = el.getBoundingClientRect()
          scrollBy({
            top: box.y + box.height / 2 - innerHeight / 2,
            behavior: "instant",
          })
          const { y } = el.getBoundingClientRect()
          await new Promise(done => setTimeout(done, 100))
          await new Promise(requestAnimationFrame)
          return Math.round(el.getBoundingClientRect().y - y)
        }),
      { timeout: WAIT },
    )
    .toBe(0)
  for (const [how, drag] of Object.entries(drags)) {
    const [first, second, ...rest] = await order()
    await drag()
    await isDragging(false)
    await page.waitForTimeout(100)
    assert.deepEqual(await order(), [second, first, ...rest], how)
  }
  // The keyboard drag keeps focus on its handle, now in the second row.
  assert.ok(
    await handles.nth(1).evaluate(el => el === document.activeElement),
    "focus after a keyboard drag",
  )
  const before = await order()
  await byKeys(back, "Escape")
  assert.deepEqual(await order(), before, "Escape puts the row back")
}

/** Type a number with a decimal, key by key, as a person does. */
async function typeNumber(field, text) {
  // By key: Firefox may take the first of three quick clicks for the only one.
  await field.click()
  await field.press("ControlOrMeta+a")
  // Slowly: a rewrite of the field between two keys has to show.
  await field.pressSequentially(text, { delay: 60 })
  assert.equal(await field.inputValue(), text)
}

/** The sort and filter menus, the slider, the calendar and the inline filter. */
async function exerciseFilters(page, root, features) {
  const body = () => root.locator("tbody").innerText()
  /** The rows, once a server's table is done. */
  const settledBody = async () => {
    await isLoaded(root)
    return body()
  }
  /** Closed, and focus back on its button, before the next key. */
  const close = async () => {
    await page.keyboard.press("Escape")
    await page.getByRole("dialog").waitFor({ state: "detached", timeout: WAIT })
  }
  const isChanged = async (before, what) => {
    for (let i = 0; i < 50; i++) {
      if ((await body()) !== before) return
      await page.waitForTimeout(100)
    }
    assert.fail(`${what} changed no rows`)
  }

  if (features.includes("slider")) {
    const all = await settledBody()
    const toolbar = root.getByRole("button", { name: "Price", exact: true })
    await (
      features.includes("date")
        ? toolbar
        : root.getByRole("button", { name: "Filter by range" })
    ).click()
    const popup = page.getByRole("dialog")
    const min = popup.getByLabel("Price minimum value")
    await typeNumber(min, "499.5")
    await isChanged(all, "the slider's field")
    const [low] = await popup.getByRole("slider").all()
    await low.press("ArrowRight")
    assert.notEqual(await min.inputValue(), "499.5")
    await popup.getByRole("button", { name: "Clear Price filter" }).click()
    await close()
    await expect.poll(body, { timeout: WAIT }).toBe(all)
  }

  if (features.includes("date")) {
    const all = await settledBody()
    await root
      .getByRole("button", { name: "Release Date", exact: true })
      .click()
    const calendar = page.getByRole("group", { name: "Release Date" })
    await calendar.getByRole("combobox", { name: "Year" }).click()
    await page.getByRole("option", { name: "2020" }).click()
    await calendar
      .getByRole("button", { name: /10.*2020/ })
      .first()
      .click()
    await isChanged(all, "a day")
    await calendar
      .getByRole("button", { name: /20.*2020/ })
      .first()
      .click()
    await root.getByText(/10, 2020 - .* 20, 2020/).waitFor({ timeout: WAIT })
    await page.getByRole("button", { name: "No date set" }).click()
    await root
      .locator("tbody")
      .getByText("No date set")
      .waitFor({ timeout: WAIT })
    await close()
    await root
      .getByRole("button", { name: "Clear Release Date filter", exact: true })
      .click()
    await expect.poll(body, { timeout: WAIT }).toBe(all)
  }

  if (features.includes("sort-menu")) {
    const before = await settledBody()
    await page.keyboard.press("s")
    const add = page.getByRole("button", { name: "Add sort" })
    await add.click()
    await add.click()
    await add.click()
    const list = page
      .getByRole("list")
      .filter({ has: page.getByRole("button", { name: /^Reorder/ }) })
    await exerciseDrag(
      page,
      list.getByRole("button", { name: /^Reorder/ }),
      () => orderOf(list),
    )
    await isChanged(before, "the sort menu")
    await page.getByRole("button", { name: "Reset sorting" }).click()
    await close()
  }

  if (features.includes("filter-menu")) {
    const all = await settledBody()
    await page.keyboard.press("f")
    const add = page.getByRole("button", { name: "Add filter" })
    for (const field of ["Price", "Brand", "Release Date"]) {
      await add.click()
      await page
        .getByRole("button", { name: "Product Name", exact: true })
        .last()
        .click()
      const option = page.getByRole("option", { name: field })
      await option.click()
      await option.waitFor({ state: "detached", timeout: WAIT })
    }
    await typeNumber(page.getByLabel("Price filter value"), "499.5")
    await page.getByLabel("Price filter value").fill("499")
    await page.getByRole("button", { name: "Brand filter value" }).click()
    await page.getByRole("option").first().click()
    await isChanged(all, "the filter menu")
    const list = page
      .getByRole("list")
      .filter({ has: page.getByRole("button", { name: /^Reorder/ }) })
    await exerciseDrag(
      page,
      list.getByRole("button", { name: /^Reorder/ }),
      () => orderOf(list),
    )
    await page.getByRole("button", { name: "Reset filters" }).click()
    await close()
    await expect.poll(body, { timeout: WAIT }).toBe(all)
  }

  if (features.includes("inline")) {
    const all = await settledBody()
    for (const [field, value] of [
      ["Price", "499"],
      ["Brand", null],
    ]) {
      await page
        .getByRole("dialog")
        .waitFor({ state: "detached", timeout: WAIT })
      await page.keyboard.press("f")
      await page.getByRole("option", { name: field }).click()
      if (value) {
        await typeNumber(page.getByRole("spinbutton", { name: field }), "499.5")
        await typeNumber(page.getByRole("spinbutton", { name: field }), value)
        await page.keyboard.press("Enter")
      } else {
        await page.getByRole("option").first().click()
      }
      await root
        .getByRole("button", { name: `Remove ${field} filter` })
        .waitFor({ timeout: WAIT })
    }
    await isChanged(all, "the inline filter")
    await root.getByRole("button", { name: "Clear all filters" }).click()
    await expect.poll(body, { timeout: WAIT }).toBe(all)
  }
}

/** The preview on a Vue page or a Svelte page. */
const PREVIEW = ":is([data-vue-preview], [data-svelte-preview])"

/** The state in the address bar, and what a server's table shows. */
async function exerciseServer(page, root, features) {
  const body = () => root.locator("tbody").innerText()
  const query = () => new URL(page.url()).searchParams
  const reset = async () => {
    await root.getByRole("button", { name: "Reset All State" }).click()
    await isLoaded(root)
  }
  if (features.includes("reset")) {
    await reset()
    const all = await body()
    await root.getByPlaceholder(/^search/i).fill("macbook")
    await expect.poll(body, { timeout: WAIT }).not.toBe(all)
    await reset()
    await expect.poll(body, { timeout: WAIT }).toBe(all)
  }

  if (features.includes("server-facet")) {
    const button = root.getByRole("button", { name: "Category" }).first()
    const books = page.getByRole("option", { name: /^Books/ })
    const total = root.getByText(/^\d+ matching rows/)
    const all = await total.innerText()
    await button.click()
    // The count of the server is the count of the rows.
    const count = (await books.innerText()).match(/\d+/)[0]
    await books.click()
    await expect(total).toContainText(`${count} matching`, { timeout: WAIT })
    await books.click()
    await expect(total).toHaveText(all, { timeout: WAIT })
    await page.keyboard.press("Escape")
    await popupOf(page).first().waitFor({ state: "detached", timeout: WAIT })
  }

  if (features.includes("sql")) {
    const sql = root.locator("pre").first()
    await root.getByPlaceholder(/^search/i).fill("macbook")
    await expect(sql).toContainText("ILIKE $1", { timeout: WAIT })
    await root.getByText("%macbook%").first().waitFor({ timeout: WAIT })
    await reset()
    await expect(sql).not.toContainText("WHERE", { timeout: WAIT })
  }

  if (features.includes("mode")) {
    const inline = root.getByRole("button", { name: "Inline Filters" })
    await inline.press("Enter")
    await expect(inline).toHaveAttribute("aria-pressed", "true")
    await page.keyboard.press("f")
    await popupOf(page).first().waitFor({ timeout: WAIT })
    await page.keyboard.press("Escape")
    await popupOf(page).first().waitFor({ state: "detached", timeout: WAIT })
    await expect.poll(() => query().get("mode")).toBe("inline")
    await root.getByRole("button", { name: "Standard Filters" }).click()
    await expect.poll(() => query().get("mode")).toBe(null)
  }

  if (features.includes("url")) {
    // A rule typed in the menu keeps the focus while the address follows.
    // Its button in view first: the menu opens next to it.
    await root
      .getByPlaceholder(/^search/i)
      .evaluate(el => el.scrollIntoView({ block: "center" }))
    await page.keyboard.press("f")
    await page.getByRole("button", { name: "Add filter" }).click()
    const value = page.getByLabel("Product Name filter value")
    await value.click()
    await page.keyboard.type("macbook", { delay: 120 })
    await expect(value).toHaveValue("macbook")
    await expect(value).toBeFocused()
    await expect.poll(() => query().get("filters")).toContain("macbook")
    await page.keyboard.press("Escape")
    await popupOf(page).first().waitFor({ state: "detached", timeout: WAIT })
    await isLoaded(root)
    const shown = await body()

    // The same address in a new tab, and the way back.
    const tab = await page.context().newPage()
    await tab.goto(page.url())
    await expect
      .poll(() => tab.locator(`${PREVIEW} tbody`).first().innerText(), {
        timeout: TIMEOUT,
      })
      .toBe(shown)
    await tab.close()
    await page.evaluate(() => history.pushState(null, "", "?search=ipad"))
    await page.goBack()
    await page.goForward()
    await expect(root.getByPlaceholder(/^search/i)).toHaveValue("ipad")
    await expect.poll(body, { timeout: WAIT }).not.toBe(shown)
    await page.goBack()
    await expect.poll(body, { timeout: WAIT }).toBe(shown)
    await reset()
    await expect.poll(() => new URL(page.url()).search).toBe("")
  }

  if (features.includes("error")) {
    const tab = await page.context().newPage()
    await tab.goto(`${page.url()}?page=20`)
    const alert = tab.getByRole("alert")
    await alert.getByText(/Failed to fetch/).waitFor({ timeout: TIMEOUT })
    await tab.getByRole("button", { name: "Retry" }).press("Enter")
    await alert.waitFor({ state: "detached", timeout: WAIT })
    await expect(rowsOf(tab.locator(PREVIEW))).toHaveCount(10)
    await tab.close()
  }
}

/** Vue has put a listener on something in the table, or nothing can be pressed. */
const isInteractive = page =>
  page.waitForFunction(
    () => {
      const stage =
        document.querySelector(
          "[data-vue-preview] [data-code-preview-panel=preview]",
        ) ?? document.body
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

async function visit(browser, url, path, viewport, script) {
  const context = await browser.newContext({ viewport })
  const page = await context.newPage()
  const errors = []
  page.on("pageerror", error => {
    if (!BROWSER_NOTICE.test(error.message)) errors.push(error.message)
  })
  page.on("console", message => {
    if (BROWSER_NOTICE.test(message.text())) return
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
    // These load their rows in the browser.
    if (!/search|server-side|drizzle/.test(path))
      assert.match(await response.text(), /<td[^>]*data-slot="table-cell"/)
    const block = path.startsWith(VIEW) && path.slice(VIEW.length)
    if (!block) await checkSidebar(page)
    const root = block
      ? page.locator("astro-island")
      : page.locator("[data-vue-preview]").first()
    await rowsOf(root).first().waitFor({ timeout: TIMEOUT })
    await root.scrollIntoViewIfNeeded()
    await isInteractive(page)
    if (script) {
      await page.addScriptTag({ content: script })
      await page.addStyleTag({
        content:
          "*,*::before,*::after{animation:none!important;transition:none!important}",
      })
    }
    const stage = block
      ? root
      : root.locator("[data-code-preview-panel=preview]")
    const popups = await exercisePopups(page, stage, script)
    if (block) {
      // As it was: a menu's check picks an item, which may sort the table.
      await page.reload()
      await isInteractive(page)
      await BLOCKS[block](page)
    } else {
      const demo = await root.getAttribute("data-vue-preview")
      await exerciseFeatures(page, stage, FEATURES[demo], script)
      if (FEATURES[demo].includes("reset"))
        await stage.getByRole("button", { name: "Reset All State" }).click()
      await exerciseFilters(page, stage, FEATURES[demo])
      await exerciseServer(page, stage, FEATURES[demo])
    }
    if (viewport === PHONE) await checkPhoneWidth(page)
    await page.waitForTimeout(300)
    assert.deepEqual(errors, [])
    return `${popups} popups`
  } finally {
    await context.close()
  }
}

/** A block's page: the live view, the files, the command and the switch. */
async function checkBlockPage(browser, url, name) {
  const page = await browser.newPage({ viewport: PHONE })
  try {
    await page.goto(`${url}/vue/blocks/${name}`, { timeout: TIMEOUT })
    await page.locator("[data-block-preview]").scrollIntoViewIfNeeded()
    await page.locator("[data-block-stage][data-ready]").waitFor()
    await checkPhoneWidth(page)
    const files = page.locator(".block-code-panel figure")
    const { length } = readdirSync(`src/registry/vue/blocks/${name}`, {
      recursive: true,
    }).filter(file => /\.\w+$/.test(file))
    await expect(files).toHaveCount(length)
    // Again until it works: the toolbar is not interactive at once.
    await expect(async () => {
      await page.getByRole("tab", { name: "Code" }).click()
      await expect(files.first()).toBeVisible({ timeout: 500 })
    }).toPass({ timeout: WAIT })
    await checkPhoneWidth(page)
    assert.ok(
      (await page.locator("main").innerText()).includes(
        `shadcn-vue@latest add @niko-table/${name}`,
      ),
    )
    const links = await page.evaluate(() =>
      [...document.querySelectorAll("a")].map(a => a.getAttribute("href")),
    )
    assert.ok(links.includes(`/blocks/${name}`), "no link to React's block")
    await page.goto(`${url}/blocks/${name}`, { timeout: TIMEOUT })
    await page.locator(`a[href="/vue/blocks/${name}"]`).first().waitFor({
      state: "attached",
    })
    return `${length} files`
  } finally {
    await page.close()
  }
}

/**
 * The switches around the demo of a home page, by mouse or by keyboard. Svelte's
 * page has the same demo.
 */
export async function checkShowcase(
  browser,
  url,
  viewport,
  { path = "/vue", isReady = isInteractive, byKeyboard = false } = {},
) {
  const page = await browser.newPage({ viewport })
  const errors = []
  page.on("pageerror", error => errors.push(error.message))
  try {
    await page.goto(url + path, { timeout: TIMEOUT })
    const demo = page.locator(".home-showcase")
    const activate = control =>
      byKeyboard ? control.press("Enter") : control.click()
    const press = name =>
      activate(demo.getByRole("button", { name, exact: true }))
    const shows = text =>
      expect(demo.getByText(text)).toBeVisible({ timeout: TIMEOUT })
    await isReady(page)
    await shows("1-10 of 500 items")

    // The filters of one style are on in the next one.
    await demo.getByPlaceholder("Search products...").fill("iphone")
    await shows("1-10 of 34 items")
    await press("Faceted")
    await shows("1-10 of 34 items")
    await checkPhoneWidth(page)
    await press("Inline")
    await shows("1-10 of 34 items")
    await checkPhoneWidth(page)

    for (const source of ["Client-side", "Server-side"]) {
      await press(source)
      await press("1M rows")
      await shows("1-10 of 1000000 items")
      await activate(demo.getByRole("button", { name: /next page/i }))
      await shows("11-20 of 1000000 items")
      await press("500 rows")
      await shows("1-10 of 500 items")
    }

    await demo.getByRole("tab", { name: "Table" }).press("ArrowRight")
    const grid = demo.locator("#showcase-panel-grid")
    await rowsOf(grid).first().waitFor({ timeout: TIMEOUT })
    assert.match(page.url(), /[?]demo=grid/)
    await grid.getByText("data-table-grid").waitFor()
    await activate(grid.getByRole("button", { name: "Faceted" }))
    await expect(
      grid.locator("button", { hasText: "Home Team" }).first(),
    ).toBeVisible()
    await grid.getByPlaceholder("Search rows...").fill("kohler")
    await expect(rowsOf(grid).first()).toContainText("Kohler")
    await checkPhoneWidth(page)

    // Back to a clean table.
    if (byKeyboard)
      await demo.getByRole("tab", { name: "Grid" }).press("ArrowLeft")
    else await demo.getByRole("tab", { name: "Table" }).click()
    await shows("1-10 of 500 items")
    assert.deepEqual(errors, [])
    return "table and grid"
  } finally {
    await page.close()
  }
}

/** A React page, with everything it loads. */
async function checkNoVue(browser, url) {
  const page = await browser.newPage()
  const files = []
  page.on("response", async response => {
    if (response.ok() && response.url().endsWith(".js"))
      files.push(response.text().then(text => [response.url(), text]))
  })
  await page.goto(`${url}/examples/basic-table`, { waitUntil: "networkidle" })
  const vue = (await Promise.all(files)).filter(([, text]) =>
    text.includes("__vue_app__"),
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
      ["/examples/basic-table", () => checkNoVue(browser, server.url)],
      ...[DESKTOP, PHONE].map(viewport => [
        `/vue home demo at ${viewport.width}px`,
        () => checkShowcase(browser, server.url, viewport),
      ]),
      ...blocks.map(name => [
        `/vue/blocks/${name}`,
        () => checkBlockPage(browser, server.url, name),
      ]),
      ...[...paths, ...blocks.map(name => VIEW + name)].flatMap(path => [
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

// Run only as a script: `test-svelte-previews.mjs` imports these.
if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === realpathSync(process.argv[1])
)
  main().catch(error => {
    console.error(error)
    process.exit(1)
  })

export {
  exerciseFeatures,
  exerciseFilters,
  exercisePopups,
  exerciseServer,
  rowsOf,
}
