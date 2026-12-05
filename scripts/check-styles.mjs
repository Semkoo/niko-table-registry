#!/usr/bin/env node
/**
 * Fails when shadcn publishes a style (a `presets` entry in config.json) of a
 * base with its own build that public/_redirects does not route to that
 * build. Without a line, the catch-all `/r/:style/:name` silently hands that
 * style the default Base UI build.
 * Run in CI (registry.yml, also weekly); needs network to ui.shadcn.com.
 */
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

// Bases checked against config.json presets, with the build each must reach.
const BASES = { radix: "r-radix", aria: "r-aria", "ui-sdk": "r-ui-sdk" }
// Older Radix styles that are not presets but still install today.
const EXTRA = {
  "new-york": "r-radix",
  "new-york-v4": "r-radix",
  default: "r-radix",
}

const repo = join(dirname(fileURLToPath(import.meta.url)), "..")
const url =
  process.env.SHADCN_CONFIG_URL || "https://ui.shadcn.com/r/config.json"

const response = await fetch(url)
if (!response.ok) {
  console.error(`Could not fetch ${url}: ${response.status}`)
  process.exit(1)
}
const { presets } = await response.json()
const expected = new Map(Object.entries(EXTRA))
for (const [base, out] of Object.entries(BASES)) {
  const styles = presets.filter(p => p.base === base)
  if (styles.length === 0) {
    console.error(`No ${base} presets found in ${url}; has the format changed?`)
    process.exit(1)
  }
  for (const p of styles) expected.set(`${base}-${p.style}`, out)
}
const routed = new Map(
  [
    ...readFileSync(join(repo, "public", "_redirects"), "utf8").matchAll(
      /^\/r\/([a-z0-9-]+)\/:name \/([a-z0-9-]+)\/:name 200$/gm,
    ),
  ].map(m => [m[1], m[2]]),
)
const missing = [...expected]
  .filter(([style, out]) => routed.get(style) !== out)
  .sort(([a], [b]) => a.localeCompare(b))
if (missing.length) {
  console.error(
    `shadcn styles not routed to their build in public/_redirects: ${missing.map(([s]) => s).join(", ")}\n` +
      missing
        .map(([s, out]) => `  add: /r/${s}/:name /${out}/:name 200`)
        .join("\n"),
  )
  process.exit(1)
}
console.log(
  `✔ All ${expected.size} shadcn styles with their own build are routed.`,
)
