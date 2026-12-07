/**
 * The code each base installs, for the docs: Base UI and Radix with the
 * adapters written into their call sites (scripts/inline-adapters.mjs), React
 * Aria and UI SDK with their adapter imports, a pass-through pointed at the
 * shadcn component. Equal code is grouped so a page carries each text once.
 */
import { join } from "node:path"
import * as prettier from "prettier"
import { cleanImports, passThroughByBase } from "./build-registry-variants.mjs"
import { inlineAdapters } from "./inline-adapters.mjs"

const BASES = ["base", "radix", "aria", "ui-sdk"]
const PREFIX = "@/components/niko-table/adapters/"

/**
 * @param {string} source
 * @param {string} fileName
 * @param {string} [root] the repo (the docs build bundles this file, so its own location is not)
 * @returns {Promise<{ bases: ("base"|"radix"|"aria"|"ui-sdk")[]; code: string }[]>}
 */
export async function codeByBase(source, fileName, root = process.cwd()) {
  if (!source.includes(PREFIX)) return [{ bases: [...BASES], code: source }]
  const passThrough = passThroughByBase(root)
  const options = await prettier.resolveConfig(join(root, "src", fileName))
  // Every base formatted alike, so only real differences split a group.
  const format = text =>
    prettier.format(text, { ...options, filepath: fileName })
  // Formatted first: cleanImports only matches double-quoted specifiers.
  const formatted = await format(source)
  const groups = new Map()
  for (const base of BASES) {
    const code = await format(
      base === "base" || base === "radix"
        ? inlineAdapters(formatted, base, fileName)
        : cleanImports(formatted, new Set(passThrough[base])),
    )
    groups.set(code, [...(groups.get(code) ?? []), base])
  }
  return [...groups].map(([code, bases]) => ({ bases, code }))
}
