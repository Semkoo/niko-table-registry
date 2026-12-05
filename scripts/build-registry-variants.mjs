#!/usr/bin/env node
/**
 * Builds each base's variant of every registry item, after `shadcn build`.
 *
 * Reads public/r/<name>.json (the default build, Base UI, untouched) and, for
 * every entry in VARIANTS, writes public/<out>/<name>.json with:
 * - each niko-table/primitives/<x>.tsx file's content replaced by
 *   <primitives>/<x>.tsx (`complete: false` keeps the source file when the
 *   variant has none; `complete: true` fails instead);
 * - niko-table registryDependencies pointed at https://niko-table.com/<out>/;
 * - shadcn registryDependencies matched to what the swapped files import
 *   (a swapped primitive's component stays only if an item file imports it);
 * - npm dependencies the swapped primitives import.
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

/** One build per base whose primitives differ from the default (Base UI). */
export const VARIANTS = [
  {
    base: "radix",
    out: "r-radix",
    primitives: "registry-radix/niko-table/primitives",
    complete: false,
  },
  {
    base: "aria",
    out: "r-aria",
    primitives: "registry-aria/niko-table/primitives",
    complete: true,
  },
  {
    // Experimental. Only the primitives whose UI SDK shape differs; the rest
    // keep the Base UI-shaped source (UI SDK's own shadcn components fit it).
    base: "ui-sdk",
    out: "r-ui-sdk",
    primitives: "registry-ui-sdk/niko-table/primitives",
    complete: false,
  },
]

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const DEFAULT_DIR = join(repo, "public", "r")
const LIVE = "https://niko-table.com/r/"
const PRIMITIVE_PATH =
  /^src\/components\/niko-table\/primitives\/([a-z-]+\.tsx)$/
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
  const registryDependencies = (item.registryDependencies ?? [])
    .map(dep =>
      dep.startsWith(LIVE)
        ? `https://niko-table.com/${variant.out}/${dep.slice(LIVE.length)}`
        : dep,
    )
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

function buildVariant(index, variant) {
  const dir = join(repo, variant.primitives)
  const out = join(repo, "public", variant.out)
  // shadcn components this variant has a primitive for (one file per name).
  const swapped = new Set(
    readdirSync(dir)
      .filter(file => file.endsWith(".tsx"))
      .map(file => file.replace(/\.tsx$/, "")),
  )
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
  // Driven by the index (not the folder), so a stale public/r file is never
  // republished in a variant.
  const items = index.items.map(({ name }) => {
    const path = join(DEFAULT_DIR, `${name}.json`)
    if (!existsSync(path)) throw new Error(`public/r/${name}.json is missing`)
    const item = variantItem(
      JSON.parse(readFileSync(path, "utf8")),
      variant,
      dir,
      swapped,
    )
    writeFileSync(
      join(out, `${name}.json`),
      JSON.stringify(item, null, 2) + "\n",
    )
    return item
  })
  // Namespace index for `shadcn search / list / view` on <base>-* styles:
  // the same entries, with each item's variant dependencies.
  const variantIndex = {
    ...index,
    items: index.items.map((entry, i) => ({
      ...entry,
      ...(items[i].dependencies ? { dependencies: items[i].dependencies } : {}),
      ...(items[i].registryDependencies
        ? { registryDependencies: items[i].registryDependencies }
        : {}),
    })),
  }
  writeFileSync(
    join(out, "registry.json"),
    JSON.stringify(variantIndex, null, 2) + "\n",
  )
  console.log(
    `✔ Built ${items.length} ${variant.base} items and registry.json in public/${variant.out}.`,
  )
}

function main() {
  const index = JSON.parse(
    readFileSync(join(DEFAULT_DIR, "registry.json"), "utf8"),
  )
  for (const variant of VARIANTS) buildVariant(index, variant)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
