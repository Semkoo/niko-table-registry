#!/usr/bin/env node
/**
 * Screenshots every block's full-screen view (/view/<name>) for its block
 * page, so the page carries a static image of the screen that crawlers and
 * readers without JavaScript can see. Writes
 * public/screenshots/blocks/<name>.webp (light theme) and <name>-dark.webp
 * (dark theme), both 1280x800; the block page shows the one that matches the
 * site theme.
 *
 * Run it after changing how a block looks, then commit the images:
 *   pnpm build && node scripts/screenshot-blocks.mjs [--url http://localhost:4484] [--only <name>]
 * Without --url it starts `astro preview` on port 4484 and stops it after.
 */
import { spawn, spawnSync } from "node:child_process"
import { mkdirSync, readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { chromium } from "playwright"
import sharp from "sharp"

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const OUT = join(repo, "public/screenshots/blocks")
const PORT = "4484"
// Same size as the <img width height> on src/pages/blocks/[block].astro.
const VIEWPORT = { width: 1280, height: 800 }
const WEBP_QUALITY = 78

function arg(name) {
  const i = process.argv.indexOf(`--${name}`)
  return i === -1 ? undefined : process.argv[i + 1]
}

const only = arg("only")
const names = [
  ...readFileSync(join(repo, "src/data/blocks.ts"), "utf8").matchAll(
    /^\s+name: "([a-z-]+)"/gm,
  ),
]
  .map(m => m[1])
  .filter(name => !only || name === only)

function startPreview() {
  const astro = join(repo, "node_modules/.bin/astro")
  const child = spawn(astro, ["preview", "--port", PORT], {
    cwd: repo,
    stdio: ["ignore", "pipe", "pipe"],
  })
  return new Promise((resolvePromise, reject) => {
    let output = ""
    const onData = data => {
      output += data
      const url = /(http:\/\/localhost:\d+)/.exec(output)?.[1]
      if (!url) return
      resolvePromise({
        url,
        stop() {
          child.kill()
          spawnSync(astro, ["preview", "stop"], { cwd: repo })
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

const preview = arg("url")
  ? { url: arg("url"), stop() {} }
  : await startPreview()
const browser = await chromium.launch()
try {
  mkdirSync(OUT, { recursive: true })
  for (const theme of ["light", "dark"]) {
    const context = await browser.newContext({
      viewport: VIEWPORT,
      colorScheme: theme,
      reducedMotion: "reduce",
    })
    await context.addInitScript(
      value => localStorage.setItem("starlight-theme", value),
      theme,
    )
    const page = await context.newPage()
    for (const name of names) {
      await page.goto(`${preview.url}/view/${name}`, {
        waitUntil: "networkidle",
      })
      await page.locator("table, [role=grid]").first().waitFor()
      // The "Built with Niko Table" badge only shows outside the iframe.
      await page.addStyleTag({
        content: "#built-with{display:none!important}",
      })
      const png = await page.screenshot()
      const fileName = theme === "dark" ? `${name}-dark.webp` : `${name}.webp`
      const { size } = await sharp(png)
        .webp({ quality: WEBP_QUALITY })
        .toFile(join(OUT, fileName))
      console.log(`${fileName} ${Math.round(size / 1024)} KB`)
    }
    await context.close()
  }
} finally {
  await browser.close()
  preview.stop()
}
