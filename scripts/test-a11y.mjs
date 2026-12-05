#!/usr/bin/env node
/**
 * Keyboard, focus and ARIA checks for the live previews, on every base.
 * Headless Chromium opens a few docs pages of the built site, picks each
 * base, opens a widget the way a person would, and runs `checkPattern` from
 * `@ui-sdk/core/testing` on it: it checks the widget against its WAI-ARIA
 * APG pattern (roles, names, id references, one tab stop) and drives its
 * keys (arrows, Home/End, typeahead, Escape, Enter, Space), failing when
 * focus falls to the body.
 *
 * `checkPattern` is experimental and only ever runs here, in the test
 * browser: esbuild bundles it into a script the page gets injected. Nothing
 * in the registry or the site imports it.
 *
 * A check that fails for a reason we do not fix here is listed in
 * KNOWN_ISSUES with its reason; it still runs, and a listed issue that no
 * longer fails fails the run, so the list stays true.
 *
 * Usage: pnpm build, then `pnpm test:a11y` (starts `astro preview`), or
 *   node scripts/test-a11y.mjs --url http://localhost:4321 [--only <text>]
 */
import { dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { build } from "esbuild"
import { chromium } from "playwright"
import {
  BASES,
  TIMEOUT,
  arg,
  check,
  pick,
  startPreview,
  waitForSwitch,
} from "./test-previews.mjs"

const POPUP_TIMEOUT = 5_000
/** One check: longer than a menu's full key walk. */
const CHECK_TIMEOUT = 30_000
const POPUP = "[role=menu],[role=listbox],[role=dialog]"

/**
 * What to check. `open` clicks a trigger in the first preview and checks
 * the popup it shows; `target` checks an element in the preview as it is.
 * The View menu and the faceted filters are popovers holding a command
 * list: a combobox (the search input) that drives a listbox, so they are
 * checked as the combobox they are. The column-header sort menu is a menu.
 */
const CHECKS = [
  {
    name: "View menu",
    path: "/examples/faceted-filter-table/",
    pattern: "combobox",
    open: 'button[aria-label="Toggle columns"]',
  },
  {
    name: "Column-header menu",
    path: "/examples/faceted-filter-table/",
    pattern: "menu",
    open: "thead button",
    text: "Sort column",
  },
  {
    name: "Faceted filter",
    path: "/examples/faceted-filter-table/",
    pattern: "combobox",
    open: "button",
    text: "Category",
  },
  {
    name: "Price range slider",
    path: "/examples/faceted-filter-table/",
    pattern: "slider",
    open: "button",
    text: "Price",
  },
  {
    name: "Row-select checkbox",
    path: "/examples/row-selection-table/",
    pattern: "checkbox",
    target: "tbody [role=checkbox], tbody input[type=checkbox]",
  },
]

/**
 * Checks that fail for a reason not fixed in this repo, by
 * `<base> <check name>`. Each still runs, and its problems must be
 * exactly the listed ones: every problem it reports matches one of
 * `expect` (a string it contains, or a RegExp), and every `expect` matches
 * a problem. So a new problem, a partly fixed one or a listed check that
 * passes all fail the run, and this list stays true.
 */
const commandInPopover = {
  // Base UI, Radix UI and UI SDK: cmdk-style command list in a popover.
  expect: ["Escape should close its popup", "focus stays here when Escape"],
  reason:
    "a command list inside a popover: the search input is a combobox whose " +
    "listbox is always shown, and Escape closes the whole popover with " +
    "focus back on its trigger (APG dialog), where the combobox check " +
    "wants the listbox alone to close and focus to stay on the input. " +
    "By design, not a bug.",
}
const ariaAutocomplete = {
  expect: ["has no element with role combobox"],
  reason:
    "React Aria's Autocomplete renders the search field as a searchbox " +
    "that drives an always-shown menu (aria-controls and " +
    "aria-activedescendant), not a combobox: upstream React Aria design.",
}
const KNOWN_ISSUES = new Map([
  ["base View menu", commandInPopover],
  ["radix View menu", commandInPopover],
  ["ui-sdk View menu", commandInPopover],
  ["aria View menu", ariaAutocomplete],
  ["base Faceted filter", commandInPopover],
  ["radix Faceted filter", commandInPopover],
  ["ui-sdk Faceted filter", commandInPopover],
  ["aria Faceted filter", ariaAutocomplete],
  [
    "radix Price range slider",
    {
      expect: [
        "End should set the value to its maximum",
        "Home should set the value to its minimum",
      ],
      reason:
        "Radix UI's slider moves the first thumb on Home and the last on " +
        "End, whichever thumb has focus (APG: the focused thumb). " +
        "Upstream Radix UI.",
    },
  ],
  [
    "ui-sdk Price range slider",
    {
      // Only the first thumb is reported, from its first value (0) on
      // the 0..2500 range; any other slider problem still fails.
      expect: [
        /thumb-0\[role=slider\]: has no accessible name;/,
        /thumb-0\[role=slider\]: Arrow(Up|Right) should raise the value from 0, but it's 0 \(/,
        /thumb-0\[role=slider\]: Arrow(Down|Left) should lower the value from 0, but it's 0 \(/,
        /thumb-0\[role=slider\]: End should set the value to its maximum, 2500, but it's 0 \(/,
      ],
      reason:
        "UI SDK 0.1.0-beta.24: (1) the thumb's native range input keeps " +
        "its first value (`.value` never follows; aria-valuetext does), " +
        "and the slider sets no aria-valuenow, so the value read back " +
        "never moves; (2) shadcn's UI SDK slider gives no way to name the " +
        "thumbs from the root (a root aria-labelledby is not passed on). " +
        "Upstream UI SDK; naming would need a UI SDK slider primitive.",
    },
  ],
])

/** `checkPattern` as a browser script that sets `window.__a11y`. */
async function bundle() {
  const result = await build({
    stdin: {
      contents: 'export { checkPattern } from "@ui-sdk/core/testing"',
      resolveDir: dirname(fileURLToPath(import.meta.url)),
    },
    bundle: true,
    format: "iife",
    globalName: "__a11y",
    platform: "browser",
    write: false,
    logLevel: "silent",
  })
  return result.outputFiles[0].text
}

/** Runs one check on one base; resolves with null or the problem. */
async function runCheck(page, baseUrl, script, item, base) {
  // The menu check presses Enter on an item, which runs it: a fresh page
  // per check keeps one check's effects out of the next.
  await page.goto(baseUrl + item.path, { waitUntil: "load", timeout: TIMEOUT })
  await waitForSwitch(page)
  const { label } = BASES.find(b => b.value === base)
  if (base !== "base") await pick(page, label)
  await check(page, item.path, base)
  await page.addScriptTag({ content: script })
  // `checkPattern` reads a popup as closed only once it is gone; exit
  // animations would keep it on screen a moment longer.
  await page.addStyleTag({
    content:
      "*,*::before,*::after{animation:none!important;transition:none!important}",
  })

  const root = page.locator("[data-preview-base]").first()
  if (item.open) {
    let trigger = root.locator(item.open)
    if (item.text) trigger = trigger.filter({ hasText: item.text })
    trigger = trigger.first()
    // Hydrated: React has attached its props to the trigger.
    await page.waitForFunction(
      t => Object.keys(t).some(key => key.startsWith("__reactProps")),
      await trigger.elementHandle(),
      { timeout: POPUP_TIMEOUT },
    )
    await page.evaluate(sel => {
      window.__prePopups = new Set(document.querySelectorAll(sel))
    }, POPUP)
    await trigger.click({ timeout: POPUP_TIMEOUT })
    try {
      await page.waitForFunction(
        sel =>
          [...document.querySelectorAll(sel)].some(
            el =>
              !window.__prePopups.has(el) &&
              el.getBoundingClientRect().height > 0,
          ),
        POPUP,
        { timeout: POPUP_TIMEOUT },
      )
    } catch {
      return `"${item.name}" did not open`
    }
    // Let the focus move into the popup finish.
    await page.waitForTimeout(300)
  }
  let target = null
  if (item.target) {
    target = (
      await page.evaluateHandle(
        sel =>
          [
            ...document
              .querySelector("[data-preview-base]")
              .querySelectorAll(sel),
          ].find(e => e.closest("td")?.checkVisibility()) ?? null,
        item.target,
      )
    ).asElement()
    if (!target) return `found nothing to check for "${item.name}"`
    // Hydrated, as for a trigger: before React attaches its handlers, Space
    // on the element does nothing.
    await page.waitForFunction(
      t => Object.keys(t).some(key => key.startsWith("__reactProps")),
      target,
      { timeout: POPUP_TIMEOUT },
    )
  }
  return page.evaluate(
    async ([item, sel, timeout, target]) => {
      let el = target
      if (item.open) {
        const shown = [...document.querySelectorAll(sel)].filter(
          e =>
            !window.__prePopups.has(e) && e.getBoundingClientRect().height > 0,
        )
        // The popup itself, not a list inside it.
        el = shown
          .filter(e => !shown.some(o => o !== e && o.contains(e)))
          .at(-1)
      }
      if (!el) return `found nothing to check for "${item.name}"`
      try {
        await Promise.race([
          window.__a11y.checkPattern(el, item.pattern),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error("check timed out")), timeout),
          ),
        ])
        return null
      } catch (error) {
        return String(error.message ?? error)
      }
    },
    [item, POPUP, CHECK_TIMEOUT, target],
  )
}

async function main() {
  const only = arg("only")
  const checks = CHECKS.filter(c => !only || c.name.includes(only))
  const script = await bundle()
  const server = arg("url")
    ? { url: arg("url"), stop() {} }
    : await startPreview()
  let browser
  const results = new Map()
  const start = Date.now()
  try {
    browser = await chromium.launch()
    // One page per base, side by side.
    await Promise.all(
      BASES.map(async ({ value }) => {
        const context = await browser.newContext({
          viewport: { width: 1280, height: 900 },
        })
        const page = await context.newPage()
        try {
          for (const item of checks) {
            let problem
            try {
              problem = await runCheck(page, server.url, script, item, value)
            } catch (error) {
              problem = error.message.split("\n")[0]
            }
            results.set(`${value} ${item.name}`, problem)
            process.stdout.write(".")
          }
        } finally {
          await context.close()
        }
      }),
    )
  } finally {
    await browser?.close()
    server.stop()
  }
  process.stdout.write("\n\n")

  const width = Math.max(...checks.map(c => c.name.length))
  console.log(
    ["check".padEnd(width), ...BASES.map(b => b.label.padEnd(10))].join("  "),
  )
  const failures = []
  const known = []
  for (const item of checks) {
    const cells = BASES.map(({ value, label }) => {
      const key = `${value} ${item.name}`
      const problem = results.get(key)
      const issue = KNOWN_ISSUES.get(key)
      if (issue && problem == null) {
        failures.push(
          `${item.name} on ${label} passes now: remove it from KNOWN_ISSUES`,
        )
        return "FIXED?"
      }
      const problems = problem?.split("\n").filter(l => l.startsWith("- "))
      const matches = (line, want) =>
        typeof want === "string" ? line.includes(want) : want.test(line)
      if (
        issue &&
        problems?.length &&
        problems.every(l => issue.expect.some(want => matches(l, want))) &&
        issue.expect.every(want => problems.some(l => matches(l, want)))
      ) {
        known.push(`${item.name} on ${label}: ${issue.reason}`)
        return "known"
      }
      if (problem != null) {
        failures.push(`${item.name} on ${label}:\n${problem}`)
        return "FAIL"
      }
      return "pass"
    })
    console.log(
      [item.name.padEnd(width), ...cells.map(c => c.padEnd(10))].join("  "),
    )
  }
  console.log(`\n(${Math.round((Date.now() - start) / 1000)}s)`)
  if (known.length) console.log(`\nKnown issues:\n${known.join("\n")}`)
  if (failures.length) {
    console.error(`\n${failures.join("\n\n")}`)
    process.exit(1)
  }
}

main().catch(error => {
  console.error(error)
  process.exit(1)
})
