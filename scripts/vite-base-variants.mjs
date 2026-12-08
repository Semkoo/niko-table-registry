/**
 * Vite plugin: compiles a docs example once more per base, for the live
 * previews. Importing `example.tsx?base=radix` gives a copy of the example
 * whose whole import graph runs on that base:
 *
 * - `@/components/ui/<name>` resolves to src/previews/<base>/ui/<name>.tsx
 *   (scripts/sync-preview-ui.mjs) when it exists;
 * - on a base with its own tree (Radix), `@/components/niko-table/<path>`
 *   resolves to that tree (`tree` in VARIANTS), and the preview loader
 *   imports the tree's examples and blocks;
 * - `@/components/niko-table/adapters/<name>` resolves to that base's adapter
 *   (VARIANTS in scripts/build-registry-variants.mjs, the files the registry
 *   ships); `rewriteForBasePlugin` first rewrites each file as the registry
 *   build does, which is what points it there;
 * - everything else resolves as usual.
 *
 * `?base=<base>` is carried to every project source file in the graph (never
 * to node_modules), so the four copies never mix. `base` (Base UI) is the
 * plain import: no query, today's build.
 */
import { existsSync } from "node:fs"
import { join, sep } from "node:path"
import { adapterNames, VARIANTS } from "./build-registry-variants.mjs"
import { rewriteForBase } from "./rewrite-for-base.mjs"

const QUERY = /[?&]base=([a-z-]+)/
const SOURCE = /\.(?:[cm]?[jt]sx?)$/

/** The base an id was compiled for, or undefined. */
export function baseOf(id) {
  return id ? QUERY.exec(id)?.[1] : undefined
}

/**
 * The file a base swaps in for an `@/` import, or undefined to resolve as
 * usual. Pure, so it is unit-tested without Vite.
 */
export function swapFor(repo, base, source, exists = existsSync) {
  const variant = VARIANTS.find(v => v.base === base)
  if (!variant) return undefined
  let file
  const ui = /^@\/components\/ui\/([a-z-]+)$/.exec(source)
  if (ui) file = join(repo, "src/previews", base, "ui", `${ui[1]}.tsx`)
  const adapter = /^@\/components\/niko-table\/adapters\/([a-z-]+)$/.exec(
    source,
  )
  if (adapter && variant.adapters)
    file = join(repo, variant.adapters, `${adapter[1]}.tsx`)
  const own = /^@\/components\/niko-table\/(.+)$/.exec(source)
  if (own && variant.tree) {
    const stem = join(repo, variant.tree, "niko-table", own[1])
    return [".tsx", ".ts"].map(ext => stem + ext).find(path => exists(path))
  }
  return file && exists(file) ? file : undefined
}

/** `id` tagged for `base`, if it is a project source file; else unchanged. */
export function tag(repo, id, base) {
  const [path, query] = id.split("?")
  if (
    query ||
    !path.startsWith(repo + sep) ||
    path.includes(`${sep}node_modules${sep}`) ||
    !SOURCE.test(path)
  )
    return id
  return `${path}?base=${base}`
}

export function baseVariants({ repo }) {
  const bases = new Set(VARIANTS.map(v => v.base))
  return {
    name: "niko-table:base-variants",
    enforce: "pre",
    async resolveId(source, importer, options) {
      // `import("./x.tsx?base=radix")` from the preview loader starts a graph.
      const asked = baseOf(source)
      const base = asked ?? baseOf(importer)
      if (!base || !bases.has(base)) return null
      const bare = asked ? source.replace(/\?.*$/, "") : source
      const swap = swapFor(repo, base, bare)
      if (swap) return tag(repo, swap, base)
      const resolved = await this.resolve(bare, importer, {
        ...options,
        skipSelf: true,
      })
      if (!resolved || resolved.external) return resolved
      return { ...resolved, id: tag(repo, resolved.id, base) }
    },
  }
}

/** shadcn's own components and the adapters: never rewritten. */
const NOT_REWRITTEN =
  /[\\/](?:node_modules|components[\\/]ui|previews|__tests__[\\/]ui|niko-table[\\/]adapters)[\\/]/

/**
 * Vite plugin: rewrites each project source file for `base` as the registry
 * build does (scripts/rewrite-for-base.mjs). Only files compiled for that
 * base (`?base=<base>`), unless `tagged` is false: then every project source
 * file (the Vitest `radix` project).
 * @param {string} base
 * @param {{ tagged?: boolean, repo?: string }} [options]
 */
export function rewriteForBasePlugin(
  base,
  { tagged = true, repo = process.cwd() } = {},
) {
  const adapters = adapterNames(base, repo)
  return {
    name: `niko-table:rewrite-for-${base}`,
    enforce: "pre",
    transform(code, id) {
      const [path] = id.split("?")
      if (tagged ? baseOf(id) !== base : id.includes("?")) return null
      if (NOT_REWRITTEN.test(path) || !SOURCE.test(path)) return null
      const out = rewriteForBase(code, base, path, adapters)
      return out === code ? null : { code: out, map: null }
    },
  }
}
