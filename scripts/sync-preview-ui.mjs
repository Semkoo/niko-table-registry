#!/usr/bin/env node
/**
 * Writes src/previews/<base>/ui/: the shadcn ui components each non-default
 * base's live docs preview runs on (the Vite plugin in
 * scripts/vite-base-variants.mjs points `@/components/ui/*` there).
 *
 * Source: the shadcn CLI this repo pins (devDependency `shadcn`), run with
 * `shadcn add <names>` in a throwaway app whose components.json has that
 * base's style (radix-vega, aria-vega, ui-sdk-vega). That is the same command
 * a reader's install runs, so the files are what they get. The CLI pulls each
 * component's own ui dependencies. npm installs are skipped (`dry-run`): the
 * site's package.json carries the packages.
 *
 * Names: every `@/components/ui/<name>` that the examples, the blocks, Niko
 * Table's own files and that base's primitives import (its swap from
 * registry-<base>/ where there is one, else the Base UI source), minus the
 * files Niko Table or another registry ships the same on every base
 * (SHARED_UI).
 *
 * Usage:
 *   node scripts/sync-preview-ui.mjs           write src/previews/<base>/ui
 *   node scripts/sync-preview-ui.mjs --check   fail if they differ (needs network)
 *
 * The output is committed and kept out of prettier and eslint, so `--check`
 * compares byte for byte. CI runs `--check` in the weekly registry workflow,
 * so a change upstream is flagged without breaking unrelated pull requests.
 */
import { spawnSync } from "node:child_process"
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import os from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { VARIANTS } from "./build-registry-variants.mjs"

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..")

/**
 * The shadcn style each base's preview uses (BASES in base-switch/bases.ts):
 * vega, like the site's own Base UI components (components.json base-vega),
 * so all four previews share one look.
 */
export const PREVIEW_STYLES = {
  radix: "radix-vega",
  aria: "aria-vega",
  "ui-sdk": "ui-sdk-vega",
}

/**
 * ui files that are the same on every base, so previews keep the site's copy:
 * `table` ships with Niko Table (data-table-ui), `sortable` from Dice UI.
 */
export const SHARED_UI = new Set(["table", "sortable"])

const SCANNED = [
  "src/registry/new-york/examples",
  "src/registry/new-york/blocks",
  "src/components/niko-table",
]
const PRIMITIVES = "src/components/niko-table/adapters"

function sourceFiles(dir) {
  return readdirSync(dir).flatMap(entry => {
    const full = join(dir, entry)
    if (statSync(full).isDirectory())
      return entry === "__tests__" ? [] : sourceFiles(full)
    return /\.tsx?$/.test(entry) ? [full] : []
  })
}

const uiImports = source =>
  [...source.matchAll(/from "@\/components\/ui\/([a-z-]+)"/g)].map(m => m[1])

/** shadcn ui names one base's previews import (before the CLI adds their dependencies). */
export function previewUiNames(base) {
  const variant = VARIANTS.find(v => v.base === base)
  if (!variant) throw new Error(`Unknown base "${base}"`)
  // An inline base (Radix) has no swaps: the source adapters' imports stand
  // for what the inlined files import.
  const swaps = variant.adapters && join(repo, variant.adapters)
  const names = new Set()
  for (const dir of SCANNED)
    for (const file of sourceFiles(join(repo, dir))) {
      // A swapped primitive is replaced by that base's file.
      const swap =
        swaps &&
        dirname(file) === join(repo, PRIMITIVES) &&
        existsSync(join(swaps, file.slice(dirname(file).length + 1)))
          ? join(swaps, file.slice(dirname(file).length + 1))
          : file
      for (const name of uiImports(readFileSync(swap, "utf8")))
        if (!SHARED_UI.has(name)) names.add(name)
    }
  return [...names].sort()
}

function run(cmd, args, cwd) {
  const result = spawnSync(cmd, args, { cwd, encoding: "utf8" })
  if (result.status !== 0)
    throw new Error(
      `${cmd} ${args.join(" ")} failed:\n${result.stdout}\n${result.stderr}`,
    )
}

/** Runs `shadcn add` for one base in a temp app; returns its ui folder. */
function generate(base, tmp) {
  const app = join(tmp, base)
  mkdirSync(join(app, "src"), { recursive: true })
  writeFileSync(
    join(app, "package.json"),
    '{ "name": "preview-ui", "private": true, "type": "module" }\n',
  )
  // The CLI installs npm packages; the site already has them.
  writeFileSync(join(app, ".npmrc"), "dry-run=true\nlegacy-peer-deps=true\n")
  writeFileSync(
    join(app, "tsconfig.json"),
    '{ "compilerOptions": { "baseUrl": ".", "paths": { "@/*": ["./src/*"] } } }\n',
  )
  writeFileSync(join(app, "src/index.css"), '@import "tailwindcss";\n')
  writeFileSync(
    join(app, "components.json"),
    JSON.stringify({
      $schema: "https://ui.shadcn.com/schema.json",
      style: PREVIEW_STYLES[base],
      rsc: false,
      tsx: true,
      tailwind: {
        config: "",
        css: "src/index.css",
        baseColor: "neutral",
        cssVariables: true,
        prefix: "",
      },
      iconLibrary: "lucide",
      aliases: {
        components: "@/components",
        utils: "@/lib/utils",
        ui: "@/components/ui",
        lib: "@/lib",
        hooks: "@/hooks",
      },
    }),
  )
  run(
    join(repo, "node_modules/.bin/shadcn"),
    ["add", ...previewUiNames(base), "--yes", "--overwrite", "--silent"],
    app,
  )
  const extra = readdirSync(join(app, "src")).filter(
    entry => !["components", "index.css"].includes(entry),
  )
  if (extra.length)
    throw new Error(
      `${base}: the CLI wrote files outside components/ui (${extra.join(", ")}); teach this script where they go.`,
    )
  return join(app, "src/components/ui")
}

function listing(dir) {
  return existsSync(dir) ? readdirSync(dir).sort() : []
}

function main() {
  const check = process.argv.includes("--check")
  const tmp = mkdtempSync(join(os.tmpdir(), "preview-ui-"))
  const drift = []
  try {
    for (const base of Object.keys(PREVIEW_STYLES)) {
      const generated = generate(base, tmp)
      const target = join(repo, "src/previews", base, "ui")
      if (check) {
        const want = listing(generated)
        const have = listing(target)
        if (want.join() !== have.join())
          drift.push(`${base}: files ${have.join(",")} != ${want.join(",")}`)
        for (const file of want)
          if (
            have.includes(file) &&
            readFileSync(join(generated, file), "utf8") !==
              readFileSync(join(target, file), "utf8")
          )
            drift.push(`${base}: ${file} differs`)
        continue
      }
      rmSync(target, { recursive: true, force: true })
      mkdirSync(dirname(target), { recursive: true })
      cpSync(generated, target, { recursive: true })
      console.log(
        `✔ ${base}: ${listing(target).length} ${PREVIEW_STYLES[base]} components in src/previews/${base}/ui`,
      )
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
  if (drift.length) {
    console.error(
      `src/previews is out of date. Run node scripts/sync-preview-ui.mjs.\n${drift.join("\n")}`,
    )
    process.exit(1)
  }
  if (check) console.log("✔ src/previews matches the shadcn CLI.")
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
