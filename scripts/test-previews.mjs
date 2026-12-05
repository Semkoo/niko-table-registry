#!/usr/bin/env node
/**
 * Proof that every live preview runs on every base. Headless Chromium visits
 * every docs page with a `<CodePreview>`, the homepage and every block page
 * of the built site, picks each base with the base switch, and checks every
 * preview on the page:
 *
 * - it shows a table or a grid;
 * - its root carries `data-preview-base=<base>` (the base really runs);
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
import { fileURLToPath } from "node:url"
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
const TIMEOUT = 60_000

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

/** Site paths to visit: pages with a CodePreview, the homepage, the blocks. */
function pages() {
  const docs = mdxFiles(DOCS)
    // A live <CodePreview>, not one quoted in a code fence.
    .filter(path =>
      /^\s*<CodePreview\b/m.test(
        readFileSync(path, "utf8").replace(/```[\s\S]*?```/g, ""),
      ),
    )
    .map(path => {
      const slug = relative(DOCS, path)
        .replace(/\.mdx$/, "")
        .replace(/(^|\/)index$/, "")
      return slug ? `/${slug}/` : "/"
    })
  const blocks = [
    ...readFileSync(join(repo, "src/data/blocks.ts"), "utf8").matchAll(
      /^\s+name: "([a-z-]+)"/gm,
    ),
  ].map(m => `/blocks/${m[1]}/`)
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
              el.querySelector("table, [role=grid]"),
          )
        )
      },
      base,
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

async function visit(browser, baseUrl, path) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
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
    for (const { value, label } of BASES) {
      errors = []
      try {
        if (value !== "base") await pick(page, label)
        await check(page, path, value)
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

async function main() {
  const only = arg("only")
  const list = pages().filter(path => !only || path.includes(only))
  const server = arg("url")
    ? { url: arg("url"), stop() {} }
    : await startPreview()
  const browser = await chromium.launch()
  const results = new Map()
  const start = Date.now()
  try {
    const queue = [...list]
    await Promise.all(
      Array.from({ length: CONCURRENCY }, async () => {
        for (let path; (path = queue.shift());) {
          results.set(path, await visit(browser, server.url, path))
          process.stdout.write(".")
        }
      }),
    )
  } finally {
    await browser.close()
    server.stop()
  }
  process.stdout.write("\n\n")

  const width = Math.max(...list.map(path => path.length))
  console.log(
    ["page".padEnd(width), ...BASES.map(b => b.label.padEnd(10))].join("  "),
  )
  const failures = []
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

main().catch(error => {
  console.error(error)
  process.exit(1)
})
