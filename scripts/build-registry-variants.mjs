#!/usr/bin/env node
/**
 * Builds each base's version of every registry item, after `shadcn build`.
 *
 * Reads public/r/<name>.json (shadcn's output from the source: plain Base UI
 * code importing `@/components/ui/<name>`) and writes, for:
 *
 * - Base UI: public/r, the source as written;
 * - a base with its own `tree` (Radix): each file's copy in that tree
 *   (`treePath`), hand-kept source;
 * - the others: every file run through scripts/rewrite-for-base.mjs, then
 *   Prettier (repo config).
 *
 * Every entry in VARIANTS goes to public/<out>/<name>.json, with niko-table
 * registryDependencies pointed at https://niko-table.com/<out>/. A base with
 * `adapters` also ships the adapter of each shadcn component its files import
 * (components/niko-table/adapters/<name>.tsx, never rewritten), the shadcn
 * components and npm packages those adapters import, and drops a swapped
 * component no file imports.
 *
 * public/_redirects serves each at /r/<base>-<style>/<name>.json, so a
 * registry URL of https://niko-table.com/r/{style}/{name}.json picks the right
 * build for every shadcn style. Deterministic: a second run writes the same
 * bytes.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import * as prettier from "prettier"
import { rewriteForBase } from "./rewrite-for-base.mjs"

/** One build per base other than the default (Base UI). */
export const VARIANTS = [
  { base: "radix", out: "r-radix", tree: "src/registry/bases/radix" },
  {
    base: "aria",
    out: "r-aria",
    adapters: "registry-aria/niko-table/adapters",
  },
  {
    // Only the adapters whose UI SDK shape differs; the rest of the source
    // fits UI SDK's own shadcn components.
    base: "ui-sdk",
    out: "r-ui-sdk",
    adapters: "registry-ui-sdk/niko-table/adapters",
  },
]

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const DEFAULT_DIR = join(repo, "public", "r")
const LIVE = "https://niko-table.com/r/"
// Peers every React app already has.
const PEERS = new Set(["react", "react-dom"])
/**
 * Adapters an item ships for the docs examples rather than its own files:
 * the examples' selection column imports the checkbox, and every example
 * installs data-table-core.
 */
export const SHIPPED_FOR_EXAMPLES = { "data-table-core": ["checkbox"] }

/**
 * Names `base` has an adapter for (registry-<base>/niko-table/adapters).
 * @param {string} base
 * @param {string} [root] the repo
 * @returns {Set<string>}
 */
export function adapterNames(base, root = repo) {
  const dir = VARIANTS.find(variant => variant.base === base)?.adapters
  return new Set(
    dir
      ? readdirSync(join(root, dir))
          .filter(file => file.endsWith(".tsx"))
          .map(file => file.slice(0, -4))
      : [],
  )
}

/**
 * Bare npm packages a source imports or re-exports at runtime. One statement
 * per match: multi-line imports end on their `} from "x"` line. Type-only
 * statements are skipped.
 */
export function npmImports(source) {
  const packages = new Set()
  const statements = source.matchAll(
    /^(import|export)\b(?! type )(?:[^\n]*\n(?!import\b|export\b))*?[^\n]*?\bfrom "([^"]+)"|^import "([^"]+)"/gm,
  )
  for (const [, , from, bare] of statements) {
    const spec = from ?? bare
    if (spec.startsWith(".") || spec.startsWith("@/")) continue
    const pkg = spec
      .split("/")
      .slice(0, spec.startsWith("@") ? 2 : 1)
      .join("/")
    if (!PEERS.has(pkg)) packages.add(pkg)
  }
  return packages
}

/** shadcn ui components a source imports (`@/components/ui/<name>`). */
const uiImports = source =>
  new Set(
    [...source.matchAll(/from "@\/components\/ui\/([a-z-]+)"/g)].map(m => m[1]),
  )

/**
 * Where a Base UI source file (path from the repo root) sits in `base`'s own
 * tree, or undefined when that base has no tree or the file is not mirrored
 * (shadcn's own components).
 */
export function treePath(base, path) {
  const tree = VARIANTS.find(variant => variant.base === base)?.tree
  if (!tree) return undefined
  for (const [from, to] of [
    ["src/components/niko-table/", "niko-table/"],
    ["src/registry/new-york/", ""],
  ])
    if (path.startsWith(from)) return `${tree}/${to}${path.slice(from.length)}`
  return undefined
}

const packageName = dep => dep.replace(/(?!^)@.*$/, "")

/** niko-table registryDependencies pointed at the variant's build. */
const pointAt = (deps, variant) =>
  deps.map(dep =>
    dep.startsWith(LIVE)
      ? `https://niko-table.com/${variant.out}/${dep.slice(LIVE.length)}`
      : dep,
  )

/** `item`'s files as `base` installs them, formatted where rewritten. */
async function rewriteFiles(item, base, adapters) {
  return Promise.all(
    item.files.map(async file => {
      const own = treePath(base, file.path)
      if (own)
        return { ...file, content: readFileSync(join(repo, own), "utf8") }
      const content = rewriteForBase(file.content, base, file.path, adapters)
      if (content === file.content) return file
      const filepath = join(repo, file.path)
      const options = await prettier.resolveConfig(filepath)
      return {
        ...file,
        content: await prettier.format(content, { ...options, filepath }),
      }
    }),
  )
}

/** `item` for a base with adapters: its files, plus the adapters they import. */
function withAdapters(item, files, variant, adapters) {
  const names = new Set(SHIPPED_FOR_EXAMPLES[item.name])
  for (const file of files)
    for (const [, name] of file.content.matchAll(
      /from "@\/components\/niko-table\/adapters\/([a-z-]+)"/g,
    ))
      names.add(name)
  const shipped = [...names].sort().map(name => ({
    path: `src/components/niko-table/adapters/${name}.tsx`,
    content: readFileSync(join(repo, variant.adapters, `${name}.tsx`), "utf8"),
    type: "registry:component",
    target: `components/niko-table/adapters/${name}.tsx`,
  }))
  const all = [...files, ...shipped]

  // ui components the item needs: whatever its files import, but only the
  // adapters may add one (e.g. data-table keeps relying on
  // data-table-ui for table.tsx rather than a bare `table`).
  const imported = new Set(all.flatMap(file => [...uiImports(file.content)]))
  const registryDependencies = pointAt(item.registryDependencies ?? [], variant)
    // Drop a swapped component none of the item's files import.
    .filter(dep => !adapters.has(dep) || imported.has(dep))
  for (const file of shipped)
    for (const name of uiImports(file.content))
      if (!registryDependencies.includes(name)) registryDependencies.push(name)

  const dependencies = [...(item.dependencies ?? [])]
  const have = new Set(dependencies.map(packageName))
  for (const file of shipped)
    for (const pkg of npmImports(file.content))
      if (!have.has(pkg)) {
        have.add(pkg)
        dependencies.push(pkg)
      }

  return {
    ...item,
    ...(dependencies.length ? { dependencies } : {}),
    ...(registryDependencies.length ? { registryDependencies } : {}),
    files: all,
  }
}

/** Writes one build of `defaults` for `base` to public/`out`. */
async function build(index, defaults, base, out) {
  const variant = VARIANTS.find(v => v.base === base)
  const adapters = adapterNames(base)
  const items = await Promise.all(
    defaults.map(async item => {
      const files = await rewriteFiles(item, base, adapters)
      if (variant?.adapters) return withAdapters(item, files, variant, adapters)
      const registryDependencies =
        variant && item.registryDependencies
          ? pointAt(item.registryDependencies, variant)
          : item.registryDependencies
      return {
        ...item,
        ...(registryDependencies ? { registryDependencies } : {}),
        files,
      }
    }),
  )
  const dir = join(repo, "public", out)
  const write = (name, json) =>
    writeFileSync(
      join(dir, `${name}.json`),
      JSON.stringify(json, null, 2) + "\n",
    )
  items.forEach((item, i) => write(index.items[i].name, item))
  write("registry", {
    ...index,
    items: index.items.map((entry, i) => ({
      ...entry,
      ...(entry.files
        ? {
            files: items[i].files.map(file =>
              Object.fromEntries(
                Object.entries(file).filter(([key]) => key !== "content"),
              ),
            ),
          }
        : {}),
      ...(items[i].dependencies ? { dependencies: items[i].dependencies } : {}),
      ...(items[i].registryDependencies
        ? { registryDependencies: items[i].registryDependencies }
        : {}),
    })),
  })
  console.log(
    `✔ Built ${items.length} ${base} items and registry.json in public/${out}.`,
  )
}

async function main() {
  const index = JSON.parse(
    readFileSync(join(DEFAULT_DIR, "registry.json"), "utf8"),
  )
  // Driven by the index (not the folder), so a stale public/r file is never
  // republished in a variant.
  const defaults = index.items.map(({ name }) => {
    const path = join(DEFAULT_DIR, `${name}.json`)
    if (!existsSync(path)) throw new Error(`public/r/${name}.json is missing`)
    return JSON.parse(readFileSync(path, "utf8"))
  })
  for (const variant of VARIANTS) {
    const out = join(repo, "public", variant.out)
    rmSync(out, { recursive: true, force: true })
    mkdirSync(out, { recursive: true })
    await build(index, defaults, variant.base, variant.out)
  }
  await build(index, defaults, "base", "r")
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main()
