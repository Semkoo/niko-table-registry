#!/usr/bin/env node
/**
 * Proof that every live preview runs on every base. Headless Chromium visits
 * every docs page with a `<CodePreview>`, the homepage and every block page
 * of the built site, picks each base with the base switch, and checks every
 * preview on the page:
 *
 * - it shows a table or a grid;
 * - its root carries `data-preview-base=<base>`, and its DOM carries that
 *   base's own markers and none of another base's (`fingerprint`), so the
 *   base really runs;
 * - its View, Sort, Filter and inline filter menus and each kind of
 *   column-header popup open and close again (click, popup shows, Escape,
 *   popup goes), and each popup sits by its trigger at its own width, inside
 *   the viewport (`checkAnchored`); the filter-heavy pages (PHONE_PAGES) are
 *   checked at 390px wide too;
 * - at 390px wide the page does not scroll sideways (every other docs page is
 *   checked for this too);
 * - afterwards it still runs that base and shows no fallback note;
 * - the sidebar is scrolled to the current page's link;
 * - on a block page, the screenshot placeholder is gone once the block shows;
 * - the page logs no console error and throws no page error meanwhile.
 *
 * Prints one row per page with a column per base, and exits non-zero on any
 * failure.
 *
 * Usage: pnpm build, then `pnpm test:previews` (starts `astro preview`), or
 *   node scripts/test-previews.mjs --url http://localhost:4321 [--only <text>]
 */
import { spawn, spawnSync } from "node:child_process"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { dirname, join, relative, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { chromium } from "playwright"

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const DOCS = join(repo, "src/content/docs")
// BASES in src/components/markdown/base-switch/bases.ts.
const BASES = [
  { value: "base", label: "Base UI" },
  { value: "radix", label: "Radix UI" },
  { value: "aria", label: "React Aria" },
  { value: "ui-sdk", label: "UI SDK" },
]
const CONCURRENCY = 4
const DESKTOP = { width: 1280, height: 900 }
const PHONE = { width: 390, height: 844 }
/** Pages whose popups are checked on a phone too: the filter-heavy ones. */
const PHONE_PAGES = new Set([
  "/",
  "/examples/advanced-table",
  "/examples/advanced-inline-table",
  "/examples/filter-prompt-table",
  "/examples/faceted-filter-table",
  "/examples/advanced-nuqs-table",
])
const TIMEOUT = 60_000
const POPUP_TIMEOUT = 5_000
/** What an opened trigger shows, on every base. */
const POPUP =
  "[role=menu],[role=listbox],[role=dialog],[data-slot=popover-content],[data-slot=dropdown-menu-content],[data-slot=select-content]"
/**
 * Pages whose previews carry no marker of a base at all (no popup trigger,
 * no checkbox; Base UI's and Radix's closed context menu triggers carry
 * none): only `data-preview-base` proves those bases there. Keep it short;
 * any other page without its base's markers fails.
 */
const NO_FINGERPRINT = new Map([
  // Plain table: no popup, no checkbox.
  ["/examples/simple-table", ["base", "radix", "aria", "ui-sdk"]],
  // Only row drag handles and closed context menu triggers.
  ["/examples/row-dnd-table", ["base", "radix", "ui-sdk"]],
  ["/examples/basic-grid", ["base"]],
  ["/examples/persistence-grid", ["base"]],
])

function arg(name) {
  const i = process.argv.indexOf(`--${name}`)
  return i === -1 ? undefined : process.argv[i + 1]
}

function mdxFiles(dir) {
  return readdirSync(dir).flatMap(entry => {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) return mdxFiles(full)
    return entry.endsWith(".mdx") ? [full] : []
  })
}

/** The site path of a docs file. */
function sitePath(file) {
  const slug = relative(DOCS, file)
    .replace(/\.mdx$/, "")
    .replace(/(^|\/)index$/, "")
  return slug ? `/${slug}` : "/"
}

/** Site paths to visit: pages with a CodePreview, the homepage, the blocks. */
function pages() {
  const docs = mdxFiles(DOCS)
    // A live <CodePreview>, not one quoted in a code fence.
    .filter(path =>
      /^\s*<CodePreview\b/m.test(
        readFileSync(path, "utf8").replace(/```[\s\S]*?```/g, ""),
      ),
    )
    .map(sitePath)
  const blocks = [
    ...readFileSync(join(repo, "src/data/blocks.ts"), "utf8").matchAll(
      /^\s+name: "([a-z-]+)"/gm,
    ),
  ].map(m => `/blocks/${m[1]}`)
  // `?demo=grid`: the homepage's Grid tab (the Table tab is the default).
  return [...new Set(["/", "/?demo=grid", ...docs.sort(), ...blocks])]
}

/**
 * Starts `astro preview`; resolves with its URL. Astro runs it in the
 * background, so `stop` shuts it down again, unless it was already running.
 */
function startPreview() {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(
      join(repo, "node_modules/.bin/astro"),
      ["preview", "--port", "4329"],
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

/** The documents that hold previews: the page, and a block page's iframe. */
async function previewDocs(page, path) {
  if (!path.startsWith("/blocks/")) return [page]
  const iframe = page.locator("iframe.block-preview-iframe")
  await iframe.scrollIntoViewIfNeeded()
  const frame = await (await iframe.elementHandle()).contentFrame()
  return [frame]
}

/** Waits until every visible preview runs `base` and shows a table or grid. */
async function check(page, path, base) {
  const docs = await previewDocs(page, path)
  for (const doc of docs)
    await doc.waitForFunction(
      want => {
        const roots = [...document.querySelectorAll("[data-preview-base]")]
          // Hidden panels (the homepage's other tab) never hydrate.
          .filter(el => el.closest("[hidden]") == null)
        return (
          roots.length > 0 &&
          roots.every(
            el =>
              el.dataset.previewBase === want &&
              // Hydrated: Astro drops `ssr` from the island once React runs.
              el.closest("astro-island[ssr]") == null &&
              el.querySelector("table, [role=grid]"),
          )
        )
      },
      base,
      { timeout: TIMEOUT },
    )
  // A block page's screenshot placeholder gives way once the block renders.
  if (path.startsWith("/blocks/"))
    await page.waitForSelector("[data-block-stage][data-ready]", {
      timeout: TIMEOUT,
    })
}

/**
 * Which bases' own DOM markers a preview root carries (runs in the browser):
 * - Base UI: `data-base-ui-*` attributes or `base-ui-` ids;
 * - Radix UI: `radix-` ids, or Radix's `data-state` values, with no React
 *   Aria marker (the React Aria menu trigger sets `data-state` too);
 * - React Aria: `data-rac`, `data-react-aria-pressable`, `react-aria` ids;
 * - UI SDK: its own slot names (`menu-*`, `checkbox-input`,
 *   `select-form-input`), a closed tooltip kept in place, or a trigger with
 *   `data-open`/`data-closed` and no other base's marker.
 */
function fingerprint(root) {
  const all = [root, ...root.querySelectorAll("*")]
  const attr = (el, test) => [...el.attributes].some(test)
  const base = all.some(el =>
    attr(
      el,
      a =>
        a.name.startsWith("data-base-ui") ||
        (["id", "aria-controls"].includes(a.name) &&
          a.value.startsWith("base-ui-")),
    ),
  )
  const aria =
    root.querySelector(
      "[data-rac],[data-react-aria-pressable],[id^=react-aria]",
    ) != null
  const radix =
    !aria &&
    root.querySelector(
      "[id^=radix-],[aria-controls^=radix-],[data-state=open],[data-state=closed],[data-state=checked],[data-state=unchecked],[data-state=indeterminate],[data-state=on],[data-state=off],[data-state=active],[data-state=inactive]",
    ) != null
  const uiSdk =
    root.querySelector(
      "[data-slot^=menu-],[data-slot=checkbox-input],[data-slot=select-form-input],[data-slot=tooltip-content][data-closed]",
    ) != null ||
    [
      ...root.querySelectorAll(
        "[data-slot$=-trigger],button[aria-haspopup],button[aria-expanded]",
      ),
    ].some(
      t =>
        (t.hasAttribute("data-closed") || t.hasAttribute("data-open")) &&
        !t.hasAttribute("data-state") &&
        !t.hasAttribute("data-rac") &&
        !t.id.startsWith("base-ui-"),
    )
  return { base, radix, aria, "ui-sdk": uiSdk }
}

/** The visible preview roots' fingerprints (runs in the browser). */
function fingerprints(src) {
  const fp = new Function(`return (${src})`)()
  return [...document.querySelectorAll("[data-preview-base]")]
    .filter(el => el.closest("[hidden]") == null)
    .map(el => fp(el))
}

/**
 * Fails unless the previews carry `want`'s markers (on at least one
 * preview; waits for data that loads late) and no preview carries another
 * base's.
 */
async function checkFingerprint(doc, want, path) {
  // Both functions go to the page as source.
  const read = ([fps, fp]) => new Function(`return (${fps})`)()(fp)
  const args = [fingerprints.toString(), fingerprint.toString()]
  if (!NO_FINGERPRINT.get(path)?.includes(want))
    try {
      await doc.waitForFunction(
        ([read, args, want]) =>
          new Function(`return (${read})`)()(args).some(fp => fp[want]),
        [read.toString(), args, want],
        { timeout: POPUP_TIMEOUT },
      )
    } catch {
      throw new Error(`fingerprint: no ${want} markers`)
    }
  for (const fp of await doc.evaluate(read, args)) {
    const others = Object.keys(fp).filter(b => b !== want && fp[b])
    if (others.length)
      throw new Error(`fingerprint: also carries ${others.join(", ")} markers`)
  }
}

/** Fails if any preview shows the fallback note (a base failed). */
async function checkNoFallback(doc, want) {
  const problem = await doc.evaluate(want => {
    for (const el of document.querySelectorAll("[data-preview-base]")) {
      if (el.closest("[hidden]")) continue
      if (el.dataset.previewBase !== want)
        return `preview runs ${el.dataset.previewBase}, not ${want}`
      const note = el.querySelector("[data-preview-fallback]")
      if (note || /Couldn.t load|hit an error/.test(el.textContent))
        return `fallback: ${(note ?? el).textContent.trim().slice(0, 120)}`
    }
    return null
  }, want)
  if (problem) throw new Error(problem)
}

/**
 * Opens and closes the View menu and one column-header popup of each kind
 * (sort, filter, range, date) in every preview: the parts most likely to
 * break on one base only.
 */
async function exercisePopups(doc, page) {
  // Wait for data that loads late (server-side examples show skeletons).
  await doc.waitForFunction(
    () =>
      ![...document.querySelectorAll("[data-preview-base]")].some(
        root =>
          root.closest("[hidden]") == null &&
          root.querySelector("[data-slot=skeleton],[aria-busy=true]"),
      ),
    null,
    { timeout: TIMEOUT },
  )
  // Found again by name before every click: a preview can re-render (and
  // replace its triggers) while it settles. No marker attributes: React
  // would report any attribute it did not render as a hydration mismatch.
  const find = name => {
    const found = []
    for (const root of document.querySelectorAll("[data-preview-base]")) {
      if (root.closest("[hidden]")) continue
      // The View menu, the toolbar's Sort, Filter and inline filter menus,
      // and the column headers' menus and filters.
      const triggers = [...root.querySelectorAll("button")].filter(
        t =>
          t.matches(
            '[aria-label="Toggle columns"], [aria-label="Open filter command menu"], thead [aria-expanded]',
          ) || /^(Sort|Filter)\d*$/.test(t.textContent.trim()),
      )
      for (const t of triggers) {
        // A toolbar can keep a second, hidden copy for small screens.
        if (!t.checkVisibility()) continue
        // Sort and Filter without their count badge, which changes.
        const label =
          t.getAttribute("aria-label") ??
          t.textContent.trim().replace(/^(Sort|Filter)\d+$/, "$1")
        if (name === undefined) found.push(label)
        else if (label === name) return t
      }
    }
    return name === undefined ? [...new Set(found)] : null
  }
  const names = await doc.evaluate(
    src => new Function(`return (${src})`)()(),
    find.toString(),
  )
  for (const name of names) {
    let lastError
    // One retry: a re-render can close a popup the moment it opens.
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await openAndClose(doc, page, find, name)
        lastError = undefined
        break
      } catch (error) {
        lastError = error
      }
    }
    if (lastError) throw lastError
  }
}

/** How far a popup may sit from its trigger, in px. */
const ANCHOR_GAP = 16
/** The widest a popup may be: min(viewport - 2 × this, POPUP_MAX_WIDTH). */
const VIEWPORT_MARGIN = 16
const POPUP_MAX_WIDTH = 600

/**
 * Fails unless the popup that just opened sits by its trigger (within
 * ANCHOR_GAP of it, above or below, and overlapping it sideways), fits the
 * viewport and is no wider than min(viewport - 32px, 600px). Catches a popup
 * sized against the viewport instead of its content (a `w-full` with no
 * positioner around it).
 */
async function checkAnchored(doc, trigger, name) {
  const box = await doc.evaluate(
    async ([sel, trigger]) => {
      const popups = [...document.querySelectorAll(sel)].filter(
        el =>
          !window.__prePopups.has(el) &&
          el.getBoundingClientRect().height > 0 &&
          getComputedStyle(el).visibility !== "hidden",
      )
      // The outermost: a popover's dialog or a menu's list sits inside it.
      const popup = popups.find(
        el => !popups.some(o => o !== el && o.contains(el)),
      )
      // Measure once the open animation (a zoom) and repositioning are done.
      await Promise.all(
        popup
          .getAnimations({ subtree: true })
          .map(a => a.finished.catch(() => {})),
      )
      await new Promise(r =>
        requestAnimationFrame(() => requestAnimationFrame(r)),
      )
      const rect = el => {
        const { left, right, top, bottom, width } = el.getBoundingClientRect()
        return { left, right, top, bottom, width }
      }
      return {
        popup: rect(popup),
        trigger: rect(trigger),
        viewport: document.documentElement.clientWidth,
      }
    },
    [POPUP, trigger],
  )
  const { popup: p, trigger: t, viewport } = box
  const px = n => Math.round(n)
  const where = `popup ${px(p.left)}–${px(p.right)} × ${px(p.top)}–${px(p.bottom)}, trigger ${px(t.left)}–${px(t.right)} × ${px(t.top)}–${px(t.bottom)}, viewport ${viewport}`
  const maxWidth = Math.min(viewport - 2 * VIEWPORT_MARGIN, POPUP_MAX_WIDTH)
  const gap = Math.max(p.top - t.bottom, t.top - p.bottom)
  const problem =
    gap > ANCHOR_GAP
      ? `${px(gap)}px from its trigger`
      : p.left > t.right + ANCHOR_GAP || p.right < t.left - ANCHOR_GAP
        ? "beside, not under or over, its trigger"
        : p.width > maxWidth
          ? `${px(p.width)}px wide (max ${maxWidth})`
          : p.left < 0 || p.right > viewport
            ? "outside the viewport"
            : null
  if (problem) throw new Error(`"${name}" popup ${problem}: ${where}`)
}

/** Clicks the trigger called `name`, waits for its popup, closes it with Escape. */
async function openAndClose(doc, page, find, name) {
  const handle = await doc.evaluateHandle(
    ([src, name]) => new Function(`return (${src})`)()(name),
    [find.toString(), name],
  )
  const trigger = handle.asElement()
  if (!trigger) throw new Error(`"${name}" went away`)
  // Hydrated: React has attached its props to the element.
  await doc.waitForFunction(
    t => Object.keys(t).some(key => key.startsWith("__reactProps")),
    trigger,
    { timeout: POPUP_TIMEOUT },
  )
  // Popups already in the document (closed, kept mounted) don't count.
  await doc.evaluate(sel => {
    window.__prePopups = new Set(document.querySelectorAll(sel))
  }, POPUP)
  // A new popup shows (runs in the page; `want` false waits for it to go).
  const shown = ([sel, want]) =>
    [...document.querySelectorAll(sel)].some(
      el =>
        !window.__prePopups.has(el) &&
        el.getBoundingClientRect().height > 0 &&
        getComputedStyle(el).visibility !== "hidden",
    ) === want
  await trigger.scrollIntoViewIfNeeded({ timeout: POPUP_TIMEOUT })
  await trigger.click({ timeout: POPUP_TIMEOUT })
  try {
    await doc.waitForFunction(shown, [POPUP, true], {
      timeout: POPUP_TIMEOUT,
    })
  } catch {
    throw new Error(`"${name}" did not open`)
  }
  // Closed again before a misplaced popup fails the check.
  const misplaced = await checkAnchored(doc, trigger, name).then(
    () => null,
    error => error,
  )
  await page.keyboard.press("Escape")
  try {
    await doc.waitForFunction(shown, [POPUP, false], {
      timeout: POPUP_TIMEOUT,
    })
  } catch {
    throw new Error(`"${name}" did not close on Escape`)
  }
  if (misplaced) throw misplaced
}

/** Waits until the base switch has hydrated, so a click on it registers. */
async function waitForSwitch(page) {
  await page.waitForFunction(
    () => {
      const toggles = document.querySelector('[aria-label="Component base"]')
      return toggles != null && !toggles.closest("astro-island[ssr]")
    },
    null,
    { timeout: TIMEOUT },
  )
}

async function pick(page, label) {
  // The toggles show from `sm` up; any switch on the page moves them all.
  await page
    .locator('[aria-label="Component base"] button', { hasText: label })
    .first()
    .click()
}

/** The sidebar, when the page has one, shows the link of the current page. */
async function checkSidebar(page) {
  const hidden = await page.evaluate(() => {
    const link = document.querySelector(
      "#starlight__sidebar [aria-current=page]",
    )
    if (!link) return false
    const { top, bottom } = link.getBoundingClientRect()
    const box = link.closest(".sidebar-content")?.getBoundingClientRect()
    return !box || top < box.top - 1 || bottom > box.bottom + 1
  })
  if (hidden) throw new Error("the sidebar does not show the current page")
}

/** At phone width, the page itself does not scroll sideways. */
async function checkPhoneWidth(page) {
  await page.setViewportSize(PHONE)
  // One frame, so a layout that follows the width has settled.
  const extra = await page.evaluate(
    () =>
      new Promise(done =>
        requestAnimationFrame(() =>
          setTimeout(() => {
            // Really scroll: the widths alone miss the scrollbar's own 15px.
            scrollTo({ left: 9_999, behavior: "instant" })
            done(scrollX)
            scrollTo({ left: 0, behavior: "instant" })
          }),
        ),
      ),
  )
  if (extra > 0)
    throw new Error(`the page scrolls sideways by ${extra}px on a phone`)
}

async function visit(browser, baseUrl, path) {
  const context = await browser.newContext({
    viewport: DESKTOP,
  })
  const page = await context.newPage()
  const result = {}
  let errors = []
  const onError = text => errors.push(text.slice(0, 300))
  const watch = target => {
    target.on("console", msg => msg.type() === "error" && onError(msg.text()))
  }
  watch(page)
  page.on("pageerror", error => onError(error.message))
  try {
    await page.goto(baseUrl + path, { waitUntil: "load", timeout: TIMEOUT })
    await checkSidebar(page)
    await waitForSwitch(page)
    for (const { value, label } of BASES) {
      errors = []
      try {
        if (value !== "base") await pick(page, label)
        await check(page, path, value)
        for (const doc of await previewDocs(page, path)) {
          await checkFingerprint(doc, value, path)
          await exercisePopups(doc, page)
          await checkNoFallback(doc, value)
        }
        try {
          await checkPhoneWidth(page)
          if (PHONE_PAGES.has(path))
            for (const doc of await previewDocs(page, path))
              await exercisePopups(doc, page)
        } catch (error) {
          throw new Error(`at ${PHONE.width}px: ${error.message}`, {
            cause: error,
          })
        } finally {
          await page.setViewportSize(DESKTOP)
        }
        // Let effects and late errors settle.
        await page.waitForTimeout(300)
        result[value] = errors.length ? `console: ${errors[0]}` : "pass"
      } catch (error) {
        result[value] = errors[0]
          ? `console: ${errors[0]}`
          : error.message.split("\n")[0]
      }
    }
  } catch (error) {
    for (const { value } of BASES)
      result[value] ??= error.message.split("\n")[0]
  } finally {
    await context.close()
  }
  return result
}

/** The phone check for the docs pages without a live preview. */
async function checkTextPages(browser, baseUrl, only) {
  const visited = new Set(pages())
  const list = mdxFiles(DOCS)
    .map(sitePath)
    .filter(path => !visited.has(path) && (!only || path.includes(only)))
  const failures = []
  const context = await browser.newContext({ viewport: PHONE })
  const page = await context.newPage()
  for (const path of list) {
    try {
      await page.goto(baseUrl + path, { waitUntil: "load", timeout: TIMEOUT })
      await checkPhoneWidth(page)
    } catch (error) {
      failures.push(`${path}: ${error.message.split("\n")[0]}`)
    }
  }
  await context.close()
  console.log(
    `\n${list.length - failures.length}/${list.length} text pages fit a phone`,
  )
  return failures
}

async function main() {
  const only = arg("only")
  const list = pages().filter(path => !only || path.includes(only))
  const server = arg("url")
    ? { url: arg("url"), stop() {} }
    : await startPreview()
  let browser
  const results = new Map()
  let textFailures
  const start = Date.now()
  try {
    // Inside the try: a failed launch still stops `astro preview`.
    browser = await chromium.launch()
    const queue = [...list]
    await Promise.all(
      Array.from({ length: CONCURRENCY }, async () => {
        for (let path; (path = queue.shift());) {
          results.set(path, await visit(browser, server.url, path))
          process.stdout.write(".")
        }
      }),
    )
    textFailures = await checkTextPages(browser, server.url, only)
  } finally {
    await browser?.close()
    server.stop()
  }
  process.stdout.write("\n\n")

  const width = Math.max(...list.map(path => path.length))
  console.log(
    ["page".padEnd(width), ...BASES.map(b => b.label.padEnd(10))].join("  "),
  )
  const failures = [...textFailures]
  for (const path of list) {
    const row = results.get(path)
    console.log(
      [
        path.padEnd(width),
        ...BASES.map(({ value }) =>
          (row[value] === "pass" ? "pass" : "FAIL").padEnd(10),
        ),
      ].join("  "),
    )
    for (const { label, value } of BASES)
      if (row[value] !== "pass")
        failures.push(`${path} on ${label}: ${row[value]}`)
  }
  console.log(
    `\n${BASES.map(({ label, value }) => `${label} ${list.filter(p => results.get(p)[value] === "pass").length}/${list.length}`).join(" · ")}  (${Math.round((Date.now() - start) / 1000)}s)`,
  )
  if (failures.length) {
    console.error(`\n${failures.join("\n")}`)
    process.exit(1)
  }
}

// Run only as a script: the other browser checks import the helpers.
if (import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch(error => {
    console.error(error)
    process.exit(1)
  })

export {
  BASES,
  DESKTOP,
  PHONE,
  POPUP,
  TIMEOUT,
  arg,
  check,
  checkAnchored,
  checkPhoneWidth,
  checkSidebar,
  pick,
  startPreview,
  waitForSwitch,
}
