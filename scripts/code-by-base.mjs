/**
 * The code each base installs, for the docs: a base's own copy of the file
 * where it has one (`own`, from its tree), else the source run through
 * scripts/rewrite-for-base.mjs. React Aria has no rewrite (its code is
 * written by hand): code that imports a shadcn component and has no React
 * Aria copy gets no React Aria group. Code that uses a shape UI SDK writes
 * differently (`hasUiSdkVersion`) and has no UI SDK copy gets no UI SDK
 * group. Equal code is grouped so a page carries each text once.
 */
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import * as prettier from "prettier"
import { hasUiSdkVersion, rewriteForBase } from "./rewrite-for-base.mjs"

const BASES = ["base", "radix", "aria", "ui-sdk"]
/** Imports the rewrite can change. */
export const REWRITTEN = /["']@\/components\/ui\//

/**
 * Whether code uses a piece React Aria writes differently, so React Aria has
 * no copy of it: a shadcn import, a JSX tag from a shadcn file React Aria
 * replaces (each src/previews/aria/ui file's Base UI exports, read from
 * src/components/ui), or a row-menu piece (`RowMenu*`).
 * @param {string} source
 * @param {string} [root] the repo
 */
export function usesAriaShapedUi(source, root = process.cwd()) {
  if (REWRITTEN.test(source)) return true
  const names = ariaShapedNames(root)
  return [...source.matchAll(/<([A-Z]\w*)/g)].some(
    ([, tag]) => tag.startsWith("RowMenu") || names.has(tag),
  )
}

const namesByRoot = new Map()
/** @param {string} root */
function ariaShapedNames(root) {
  if (!namesByRoot.has(root)) {
    const names = new Set()
    for (const file of readdirSync(join(root, "src/previews/aria/ui"))) {
      const base = readFileSync(join(root, "src/components/ui", file), "utf8")
      for (const [, list] of base.matchAll(/^export\s*\{([^}]*)\}/gm))
        for (const name of list.split(","))
          if (/^[A-Z]/.test(name.trim())) names.add(name.trim())
      for (const [, name] of base.matchAll(
        /^export\s+(?:function|const)\s+([A-Z]\w*)/gm,
      ))
        names.add(name)
    }
    namesByRoot.set(root, names)
  }
  return namesByRoot.get(root)
}

/**
 * @param {string} source
 * @param {string} fileName
 * @param {string} [root] the repo (the docs build bundles this file, so its own location is not)
 * @param {Partial<Record<"radix"|"aria"|"ui-sdk", string>>} [own] a base's own copy of the file
 * @returns {Promise<{ bases: ("base"|"radix"|"aria"|"ui-sdk")[]; code: string }[]>}
 */
export async function codeByBase(
  source,
  fileName,
  root = process.cwd(),
  own = {},
) {
  const groups = new Map()
  const add = (code, base) =>
    groups.set(code, [...(groups.get(code) ?? []), base])
  const skip = base =>
    base === "ui-sdk" && own[base] === undefined && !hasUiSdkVersion(source)
  if (!REWRITTEN.test(source)) {
    for (const base of BASES) if (!skip(base)) add(own[base] ?? source, base)
    return [...groups].map(([code, bases]) => ({ bases, code }))
  }
  const options = await prettier.resolveConfig(join(root, "src", fileName))
  // Every base formatted alike, so only real differences split a group.
  const format = text =>
    prettier.format(text, { ...options, filepath: fileName })
  const formatted = await format(source)
  for (const base of BASES) {
    if ((base === "aria" && own.aria === undefined) || skip(base)) continue
    add(
      await format(own[base] ?? rewriteForBase(formatted, base, fileName)),
      base,
    )
  }
  return [...groups].map(([code, bases]) => ({ bases, code }))
}
