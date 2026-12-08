/**
 * The code each base installs, for the docs: a base's own copy of the file
 * where it has one (`own`, from its tree), else the source run through
 * scripts/rewrite-for-base.mjs. React Aria has no rewrite (its code is
 * written by hand): code that imports a shadcn component and has no React
 * Aria copy gets no React Aria group. Equal code is grouped so a page carries
 * each text once.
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
  if (!REWRITTEN.test(source) && !hasPanels(fileName)) {
    for (const base of BASES) add(own[base] ?? source, base)
    return [...groups].map(([code, bases]) => ({ bases, code }))
  }
  const options = await prettier.resolveConfig(join(root, "src", fileName))
  // Every base formatted alike, so only real differences split a group.
  const format = text =>
    prettier.format(text, { ...options, filepath: fileName })
  // Formatted first: the import rewrite only matches double-quoted specifiers.
  const formatted = await format(source)
  for (const base of BASES) {
    if (base === "aria" && own.aria === undefined) continue
    add(
      await format(
        own[base] ??
          rewriteForBase(formatted, base, fileName, adapterNames(base, root)),
      ),
      base,
    )
  }
  return [...groups].map(([code, bases]) => ({ bases, code }))
}
