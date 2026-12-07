#!/usr/bin/env node
/**
 * Builds each base's variant of every registry item, after `shadcn build`.
 *
 * Reads public/r/<name>.json (the default build, Base UI, untouched) and, for
 * every entry in VARIANTS, writes public/<out>/<name>.json with:
 * - each niko-table/adapters/<x>.tsx file's content replaced by
 *   <adapters>/<x>.tsx (`complete: false` keeps the source file when the
 *   variant has none; `complete: true` fails instead);
 * - niko-table registryDependencies pointed at https://niko-table.com/<out>/;
 * - shadcn registryDependencies matched to what the swapped files import
 *   (a swapped primitive's component stays only if an item file imports it);
 * - npm dependencies the swapped primitives import.
 *
 * Then every build, the default included, drops the primitives that only pass
 * a shadcn component through: its files import `@/components/ui/<x>` instead.
 *
 * The default (Base UI) and Radix builds ship no adapter at all: every file is
 * run through scripts/inline-adapters.mjs, which writes the adapters into
 * their call sites, then Prettier (repo config). A shadcn component a file
 * now imports that no item in its dependency chain lists is added to the
 * item's registryDependencies.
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
import { inlineAdapters } from "./inline-adapters.mjs"

/** One build per base whose primitives differ from the default (Base UI). */
export const VARIANTS = [
  // No adapter folder: the build writes the adapters into their call sites.
  { base: "radix", out: "r-radix", inline: true },
  {
    base: "aria",
    out: "r-aria",
    adapters: "registry-aria/niko-table/adapters",
    complete: true,
  },
  {
    // Experimental. Only the primitives whose UI SDK shape differs; the rest
    // keep the Base UI-shaped source (UI SDK's own shadcn components fit it).
    base: "ui-sdk",
    out: "r-ui-sdk",
    adapters: "registry-ui-sdk/niko-table/adapters",
    complete: false,
  },
]

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const DEFAULT_DIR = join(repo, "public", "r")
const LIVE = "https://niko-table.com/r/"
const NIKO_DEP =
  /^https:\/\/niko-table\.com\/r(?:-[a-z-]+)?\/([a-z0-9-]+)\.json$/
const ADAPTERS = join(repo, "src/components/niko-table/adapters")
const PRIMITIVE_PATH = /^src\/components\/niko-table\/adapters\/([a-z-]+\.tsx)$/
// Peers every React app already has.
const PEERS = new Set(["react", "react-dom"])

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
function uiImports(source) {
  return new Set(
    [...source.matchAll(/from "@\/components\/ui\/([a-z-]+)"/g)].map(m => m[1]),
  )
}

const packageName = dep => dep.replace(/(?!^)@.*$/, "")

/** True when a primitive only re-exports `@/components/ui/<name>`. */
export function isPassThrough(source, name) {
  const code = source
    .replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$|^"use client"$/gm, "")
    .trim()
  const match =
    /^import \{([^}]*)\} from "@\/components\/ui\/([a-z-]+)"\s+export \{([^}]*)\}$/.exec(
      code,
    )
  if (!match || match[2] !== name) return false
  const names = list =>
    list
      .split(",")
      .map(part => part.trim())
      .filter(Boolean)
      .sort()
      .join()
  return names(match[1]) === names(match[3])
}

/** Points imports of the `names` primitives at the shadcn component. */
export function cleanImports(source, names) {
  return source.replace(
    /"@\/components\/niko-table\/adapters\/([a-z-]+)"/g,
    (specifier, name) =>
      names.has(name) ? `"@/components/ui/${name}"` : specifier,
  )
}

/** Names of the primitives in `items` that are pass-throughs. */
function passThroughs(items) {
  const names = new Set()
  for (const file of items.flatMap(item => item.files)) {
    const name = PRIMITIVE_PATH.exec(file.path)?.[1].replace(/\.tsx$/, "")
    if (name && isPassThrough(file.content, name)) names.add(name)
  }
  return names
}

/**
 * `{ base: [names] }`: the primitives each build does not ship (for the docs).
 * @param {string} [root]
 * @returns {Record<string, string[]>}
 */
export function passThroughByBase(root = repo) {
  const source = join(root, "src/components/niko-table/adapters")
  const dirs = [
    ["base", null],
    ...VARIANTS.map(v => [v.base, v.inline ? null : join(root, v.adapters)]),
  ]
  return Object.fromEntries(
    dirs.map(([base, dir]) => [
      base,
      readdirSync(source)
        .map(file => file.replace(/\.tsx$/, ""))
        .filter(name => {
          // An inline build ships no adapter.
          if (!dir) return true
          const swap = join(dir, `${name}.tsx`)
          const path = existsSync(swap) ? swap : join(source, `${name}.tsx`)
          return isPassThrough(readFileSync(path, "utf8"), name)
        }),
    ]),
  )
}

function withoutPassThroughs(files, names) {
  return files.filter(
    file => !names.has(PRIMITIVE_PATH.exec(file.path)?.[1].slice(0, -4)),
  )
}

/**
 * Writes one build to `out`. Dependencies are left alone: the item that shipped
 * a dropped primitive still lists its shadcn component.
 */
function writeBuild(out, index, items, names = passThroughs(items)) {
  const write = (name, json) =>
    writeFileSync(
      join(out, `${name}.json`),
      JSON.stringify(json, null, 2) + "\n",
    )
  items.forEach((item, i) =>
    write(index.items[i].name, {
      ...item,
      files: withoutPassThroughs(item.files, names).map(file => ({
        ...file,
        content: cleanImports(file.content, names),
      })),
    }),
  )
  write("registry", {
    ...index,
    items: index.items.map((entry, i) => ({
      ...entry,
      ...(entry.files
        ? { files: withoutPassThroughs(entry.files, names) }
        : {}),
      ...(items[i].dependencies ? { dependencies: items[i].dependencies } : {}),
      ...(items[i].registryDependencies
        ? { registryDependencies: items[i].registryDependencies }
        : {}),
    })),
  })
}

/** shadcn components `item` and every Niko Table item it depends on list. */
function listedUi(item, byName, seen = new Set()) {
  const names = new Set()
  if (seen.has(item.name)) return names
  seen.add(item.name)
  for (const dep of item.registryDependencies ?? []) {
    const niko = NIKO_DEP.exec(dep)?.[1]
    if (!niko) names.add(dep)
    else if (byName.has(niko))
      for (const name of listedUi(byName.get(niko), byName, seen))
        names.add(name)
  }
  return names
}

/**
 * `item` with its adapters written into their call sites for `base`: no
 * adapter file, every other file inlined and formatted, and any shadcn
 * component that adds that its dependency chain does not list.
 */
async function inlineItem(item, base, byName, adapters) {
  const files = await Promise.all(
    item.files
      .filter(file => !PRIMITIVE_PATH.test(file.path))
      .map(async file => {
        const content = inlineAdapters(file.content, base, file.path)
        if (content === file.content) return file
        const filepath = join(repo, file.path)
        const options = await prettier.resolveConfig(filepath)
        return {
          ...file,
          content: await prettier.format(content, { ...options, filepath }),
        }
      }),
  )
  const listed = listedUi(item, byName)
  const added = adapters.filter(
    name =>
      !listed.has(name) &&
      files.some(file => uiImports(file.content).has(name)),
  )
  const registryDependencies = [...(item.registryDependencies ?? []), ...added]
  return {
    ...item,
    ...(registryDependencies.length ? { registryDependencies } : {}),
    files,
  }
}

/** Writes an inline build of `items` (already pointed at `out`) to `out`. */
async function buildInline(out, index, items, base, defaults) {
  const adapters = readdirSync(ADAPTERS).map(file => file.replace(/\.tsx$/, ""))
  const byName = new Map(defaults.map(item => [item.name, item]))
  const inlined = await Promise.all(
    items.map(item => inlineItem(item, base, byName, adapters)),
  )
  writeBuild(out, index, inlined, new Set(adapters))
}

/** niko-table registryDependencies pointed at the variant's build. */
const pointAt = (deps, variant) =>
  deps.map(dep =>
    dep.startsWith(LIVE)
      ? `https://niko-table.com/${variant.out}/${dep.slice(LIVE.length)}`
      : dep,
  )

function variantItem(item, variant, dir, swapped) {
  const files = item.files.map(file => {
    const match = PRIMITIVE_PATH.exec(file.path)
    if (!match) return file
    if (!swapped.has(match[1].replace(/\.tsx$/, ""))) {
      if (variant.complete)
        throw new Error(
          `${item.name}: no ${variant.base} build of ${file.path}`,
        )
      return file
    }
    return { ...file, content: readFileSync(join(dir, match[1]), "utf8") }
  })

  // ui components the item needs: whatever its files import, but only the
  // primitives may add one (e.g. data-table keeps relying on
  // data-table-ui for table.tsx rather than a bare `table`).
  const imported = new Set(files.flatMap(file => [...uiImports(file.content)]))
  const primitiveImports = new Set(
    files
      .filter(file => PRIMITIVE_PATH.test(file.path))
      .flatMap(file => [...uiImports(file.content)]),
  )
  const registryDependencies = pointAt(item.registryDependencies ?? [], variant)
    // Drop a swapped primitive's component none of the item's files import.
    .filter(dep => !swapped.has(dep) || imported.has(dep))
  for (const name of primitiveImports)
    if (!registryDependencies.includes(name)) registryDependencies.push(name)

  const dependencies = [...(item.dependencies ?? [])]
  const have = new Set(dependencies.map(packageName))
  for (const file of files) {
    if (!PRIMITIVE_PATH.test(file.path)) continue
    for (const pkg of npmImports(file.content))
      if (!have.has(pkg)) {
        have.add(pkg)
        dependencies.push(pkg)
      }
  }

  return {
    ...item,
    ...(dependencies.length ? { dependencies } : {}),
    ...(registryDependencies.length ? { registryDependencies } : {}),
    files,
  }
}

async function buildVariant(index, defaults, variant) {
  const out = join(repo, "public", variant.out)
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
  if (variant.inline) {
    const items = defaults.map(item =>
      item.registryDependencies
        ? {
            ...item,
            registryDependencies: pointAt(item.registryDependencies, variant),
          }
        : item,
    )
    await buildInline(out, index, items, variant.base, defaults)
    console.log(
      `✔ Built ${items.length} ${variant.base} items and registry.json in public/${variant.out}.`,
    )
    return
  }
  const dir = join(repo, variant.adapters)
  // shadcn components this variant has a primitive for (one file per name).
  const swapped = new Set(
    readdirSync(dir)
      .filter(file => file.endsWith(".tsx"))
      .map(file => file.replace(/\.tsx$/, "")),
  )
  const items = defaults.map(item => variantItem(item, variant, dir, swapped))
  writeBuild(out, index, items)
  console.log(
    `✔ Built ${items.length} ${variant.base} items and registry.json in public/${variant.out}.`,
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
  // The variants are built from shadcn's output, which this script rewrites.
  const raw = defaults.some(item =>
    item.files.some(file => file.path.endsWith("/adapters/button.tsx")),
  )
  if (!raw)
    throw new Error("public/r is already rewritten: run `shadcn build` first")
  for (const variant of VARIANTS) await buildVariant(index, defaults, variant)
  await buildInline(DEFAULT_DIR, index, defaults, "base", defaults)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main()
