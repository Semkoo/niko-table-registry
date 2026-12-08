/**
 * The code each base installs, for the docs: the source run through
 * scripts/rewrite-for-base.mjs for every base. Equal code is grouped so a
 * page carries each text once.
 */
import { join } from "node:path"
import * as prettier from "prettier"
import { adapterNames } from "./build-registry-variants.mjs"
import { hasPanels, rewriteForBase } from "./rewrite-for-base.mjs"

const BASES = ["base", "radix", "aria", "ui-sdk"]
/** Imports the rewrite can change. */
export const REWRITTEN = /["']@\/components\/ui\//

/**
 * @param {string} source
 * @param {string} fileName
 * @param {string} [root] the repo (the docs build bundles this file, so its own location is not)
 * @returns {Promise<{ bases: ("base"|"radix"|"aria"|"ui-sdk")[]; code: string }[]>}
 */
export async function codeByBase(source, fileName, root = process.cwd()) {
  if (!REWRITTEN.test(source) && !hasPanels(fileName))
    return [{ bases: [...BASES], code: source }]
  const options = await prettier.resolveConfig(join(root, "src", fileName))
  // Every base formatted alike, so only real differences split a group.
  const format = text =>
    prettier.format(text, { ...options, filepath: fileName })
  // Formatted first: the import rewrite only matches double-quoted specifiers.
  const formatted = await format(source)
  const groups = new Map()
  for (const base of BASES) {
    const code = await format(
      rewriteForBase(formatted, base, fileName, adapterNames(base, root)),
    )
    groups.set(code, [...(groups.get(code) ?? []), base])
  }
  return [...groups].map(([code, bases]) => ({ bases, code }))
}
