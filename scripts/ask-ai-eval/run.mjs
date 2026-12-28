#!/usr/bin/env node
/**
 * Tests the models Ask AI could run: every question in questions.ts, asked three
 * times, through the same docs search, prompt and settings as /ask. Saves every
 * answer in results/. The scoring rules are in score.ts.
 *
 * Needs `pnpm build` first (dist/ai-bundle.json), a computer with WebGPU, and
 * about 4 GB of downloads the first time.
 *
 * Usage: node scripts/ask-ai-eval/run.mjs [--rounds 3] [--search-only] [model id ...]
 * --search-only checks what the docs search finds, without running a model.
 */
import { execFileSync } from "node:child_process"
import { writeFileSync } from "node:fs"
import { cpus } from "node:os"
import { join } from "node:path"
import { parseArgs } from "node:util"
import { chromium } from "playwright"
import { createServer } from "vite"

const here = import.meta.dirname
const root = join(here, "../..")
const cache = join(root, "node_modules/.cache/ask-ai-eval")
const { values, positionals } = parseArgs({
  options: {
    rounds: { type: "string", default: "3" },
    "search-only": { type: "boolean", default: false },
  },
  allowPositionals: true,
})
const models = positionals.length
  ? positionals
  : ["2B", "4B", "0.8B"].map(size => `Qwen3.5-${size}-q4f16_1-MLC`)

const server = await createServer({
  configFile: false,
  root,
  cacheDir: join(cache, "vite"),
  server: { port: 4391, hmr: false, watch: null },
  optimizeDeps: { entries: [], include: ["@mlc-ai/web-llm", "minisearch"] },
  appType: "mpa",
  logLevel: "error",
})
await server.listen()
// The profile keeps the downloaded models for the next run.
const context = await chromium.launchPersistentContext(join(cache, "profile"), {
  channel: "chromium",
  args: ["--enable-unsafe-webgpu", "--use-angle=metal", "--enable-gpu"],
})
try {
  const page = await context.newPage()
  page.setDefaultTimeout(0)
  let last = ""
  page.on("console", message => {
    const text = message.text()
    if (text !== last && /^(load|answer)/.test(text)) console.log(text)
    else if (message.type() === "error") console.error(text)
    last = text
  })
  page.on("pageerror", error => console.error(error.message))
  const open = async () => {
    await page.goto(`${server.resolvedUrls.local[0]}scripts/ask-ai-eval/`)
    await page.waitForFunction(() => window.askAll, null, { timeout: 60_000 })
  }
  await open()
  const missed = await page.evaluate(() => window.missedBySearch())
  writeFileSync(
    join(here, "results", "missed-by-search.json"),
    `${JSON.stringify(missed, null, 2)}\n`,
  )
  for (const model of values["search-only"] ? [] : models) {
    await open()
    const answers = await page.evaluate(
      ([id, rounds]) => window.askAll(id, rounds),
      [model, Number(values.rounds)],
    )
    const commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], {
      cwd: root,
      encoding: "utf8",
    }).trim()
    const file = join(here, "results", `${model}.json`)
    const date = new Date().toISOString().slice(0, 10)
    const saved = { model, date, commit, computer: cpus()[0].model, answers }
    writeFileSync(file, `${JSON.stringify(saved, null, 2)}\n`)
    console.log("saved", file)
  }
} finally {
  await context.close()
  await server.close()
}
