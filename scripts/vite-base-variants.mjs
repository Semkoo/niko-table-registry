/**
 * Vite plugin: compiles a docs example once more per base, for the live
 * previews. Importing `example.tsx?base=radix` gives a copy of the example
 * whose whole import graph runs on that base:
 *
 * - `@/components/ui/<name>` resolves to src/previews/<base>/ui/<name>.tsx
 *   (scripts/sync-preview-ui.mjs) when it exists;
 * - `@/components/niko-table/adapters/<name>` resolves to that base's swap
 *   (VARIANTS in scripts/build-registry-variants.mjs, the files the registry
 *   ships) when it exists; a base the registry builds `inline` (Radix) has
 *   none: `inlineAdaptersPlugin` writes the adapters into each file first,
 *   as the registry build does;
 * - everything else resolves as usual.
 *
 * `?base=<base>` is carried to every project source file in the graph (never
 * to node_modules), so the four copies never mix. `base` (Base UI) is the
 * plain import: no query, today's build.
 */
import { existsSync } from "node:fs"
import { join, sep } from "node:path"
import { VARIANTS } from "./build-registry-variants.mjs"
import { inlineAdapters } from "./inline-adapters.mjs"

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
  const primitive = /^@\/components\/niko-table\/adapters\/([a-z-]+)$/.exec(
    source,
  )
  if (primitive && variant.adapters)
    file = join(repo, variant.adapters, `${primitive[1]}.tsx`)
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

/**
 * Vite plugin: writes the adapters into each project source file for `base`
 * ("base" or "radix"), as the registry build does (scripts/inline-adapters.mjs).
 * Only files compiled for that base (`?base=<base>`), unless `tagged` is
 * false: then every project source file (the Vitest `radix` project).
 */
export function inlineAdaptersPlugin(base, { tagged = true } = {}) {
  return {
    name: `niko-table:inline-adapters-${base}`,
    enforce: "pre",
    transform(code, id) {
      const [path] = id.split("?")
      if (tagged ? baseOf(id) !== base : id.includes("?")) return null
      if (path.includes(`${sep}node_modules${sep}`) || !SOURCE.test(path))
        return null
      if (!code.includes("@/components/niko-table/adapters/")) return null
      return { code: inlineAdapters(code, base, path), map: null }
    },
  }
}
