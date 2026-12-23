#!/usr/bin/env node
/**
 * Runs the Performance page's benchmark on the built site in headless
 * Chromium, as a phone (390px wide, 10K rows): Niko Grid on every base, and
 * Niko Table on Base UI. Every step must end with a result, sorting, filtering
 * and searching must change the rows, the page must not scroll sideways, and
 * nothing may log an error. The numbers themselves are
 * not checked: they depend on the machine.
 *
 * Usage: pnpm build, then `pnpm test:benchmark`.
 */
import { chromium } from "playwright"
import { BASES, startPreview } from "./test-previews.mjs"

// One step each, in src/components/benchmark/steps.ts.
const STEPS = { "Niko Table": 8, "Niko Grid": 11 }
const RUNS = [
  ["Niko Table", "base"],
  ...BASES.map(({ value }) => ["Niko Grid", value]),
]

/** A step that changes nothing is fast too: see that each one does its work. */
async function checkCommands(page) {
  const frame = page.frameLocator("iframe[title$=benchmark]")
  const rows = frame.locator("tbody tr[data-row-id]")
  const firstRow = async (name, value) => {
    await frame.locator("body").evaluate(
      (body, detail) => {
        for (const target of body.querySelectorAll("[data-benchmark-target]"))
          target.dispatchEvent(new CustomEvent("benchmark", { detail }))
      },
      { name, value },
    )
    await page.waitForTimeout(500)
    // A grid's cells are inputs in the row being edited: read those too.
    return rows
      .first()
      .evaluate(row =>
        [row, ...row.querySelectorAll("input")]
          .map(el => el.value ?? el.textContent)
          .join(" "),
      )
  }
  const errors = []
  for (const [name, value, off, text] of [
    ["sort", "asc", undefined, "Ava"],
    ["filter", "Remote", undefined, "Remote"],
    ["search", "toronto", "", "Toronto"],
  ]) {
    const before = await firstRow(name, off)
    if (before.includes(text)) errors.push(`${name}: ${text} was first already`)
    const after = await firstRow(name, value)
    if (!after.includes(text)) errors.push(`${name}: the first row is ${after}`)
    await firstRow(name, off)
  }
  return errors
}

async function run(browser, url, view, base) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  })
  // The base picker's own storage key (base-switch/bases.ts).
  await context.addInitScript(
    value => localStorage.setItem("niko-table:base", value),
    base,
  )
  const page = await context.newPage()
  const errors = []
  page.on("console", m => m.type() === "error" && errors.push(m.text()))
  page.on("pageerror", error => errors.push(String(error)))
  await page.goto(`${url}/getting-started/performance`)
  // Hydrated: Astro drops `ssr` from the island once React runs.
  await page
    .locator("astro-island:not([ssr]) button", { hasText: "Run benchmark" })
    .waitFor()
  await page.getByRole("button", { name: view, exact: true }).click()
  await page.getByRole("button", { name: "Run benchmark" }).click()
  const results = page.locator("section[aria-labelledby=benchmark-results]")
  await results
    .getByRole("button", { name: "Copy results" })
    .waitFor({ timeout: 60_000 })
  const steps = await results.locator("tbody tr").count()
  if (steps !== STEPS[view]) errors.push(`${steps} results, not ${STEPS[view]}`)
  const ran = await page
    .frameLocator("iframe[title$=benchmark]")
    .locator("[data-preview-base]")
    .getAttribute("data-preview-base")
  if (ran !== base) errors.push(`ran ${ran}`)
  errors.push(...(await checkCommands(page)))
  const extra = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  )
  if (extra > 0) errors.push(`the page scrolls sideways by ${extra}px`)
  await context.close()
  return errors
}

const preview = await startPreview()
const browser = await chromium.launch()
let failed = false
try {
  // At once: only whether they finish counts, not how fast.
  await Promise.all(
    RUNS.map(async ([view, base]) => {
      const errors = await run(browser, preview.url, view, base).catch(e => [
        e.message,
      ])
      failed ||= errors.length > 0
      console.log(`${view} · ${base}: ${errors.join("; ") || "pass"}`)
    }),
  )
} finally {
  await browser.close()
  preview.stop()
}
process.exit(failed ? 1 : 0)
