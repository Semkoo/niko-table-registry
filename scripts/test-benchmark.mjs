#!/usr/bin/env node
/**
 * Runs the Performance page's benchmark on the built site in headless
 * Chromium, as a phone (390px wide, 10K rows): Niko Grid on every base, and
 * Niko Table on Base UI, then on Radix UI to compare the two. Every step must end with a result, sorting, filtering
 * and searching must change the rows, the page must not scroll sideways, and
 * nothing may log an error. The numbers themselves are
 * not checked: they depend on the machine.
 *
 * The Vue and Svelte pages run both views the same way.
 *
 * Usage: pnpm build, then `pnpm test:benchmark [react|vue|svelte]`.
 */
import { chromium } from "playwright"
import { BASES, startPreview } from "./test-previews.mjs"

// One step each, in src/components/benchmark/steps.ts.
const STEPS = { "Niko Table": 8, "Niko Grid": 11 }
const VIEWS = Object.keys(STEPS)
const FRAMEWORKS = {
  react: [
    ["Niko Table", "base"],
    ...BASES.map(({ value }) => ["Niko Grid", value]),
  ],
  vue: VIEWS.map(view => [view, "vue"]),
  svelte: VIEWS.map(view => [view, "svelte"]),
}
const [only] = process.argv.slice(2)
if (only && !FRAMEWORKS[only]) throw new Error(`No framework "${only}"`)
const RUNS = only ? FRAMEWORKS[only] : Object.values(FRAMEWORKS).flat()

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

/** A base picked mid-run stops it; a finished second run is compared. */
async function checkCompare(page) {
  const errors = []
  const run = page.getByRole("button", { name: "Run benchmark" })
  const pick = async label => {
    await page
      .locator("[data-preview-frame]")
      .filter({ has: page.locator("iframe[title$=benchmark]") })
      .locator("xpath=preceding-sibling::*")
      .getByRole("combobox", { name: "Component base" })
      .click()
    await page.getByRole("option", { name: label }).click()
  }
  const compare = page.locator("section[aria-labelledby=benchmark-compare]")
  if (await compare.count()) errors.push("compares a single run")
  await run.click()
  await page.getByRole("status").filter({ hasText: "2 of" }).waitFor()
  await pick("Radix")
  await run.waitFor({ timeout: 2_000 })
  await run.click()
  await compare.waitFor({ timeout: 60_000 })
  const heads = await compare.locator("thead th").allTextContents()
  // The stopped run did not replace the finished one.
  if (heads.join("|") !== "Step|Base UI, 10K|Radix UI, 10K")
    errors.push(`compares ${heads.join("|")}`)
  const badge = await page
    .locator("[data-preview-frame] .nt-bar-base")
    .filter({ hasText: "Radix UI" })
    .count()
  if (!badge) errors.push("the badge does not say Radix UI")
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
  const isReact = !FRAMEWORKS[base]
  await page.goto(
    `${url}${isReact ? "" : `/${base}`}/getting-started/performance`,
  )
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
  if (isReact && view === "Niko Table")
    errors.push(...(await checkCompare(page)))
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
