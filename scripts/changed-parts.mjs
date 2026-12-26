/**
 * Which browser tests a pull request needs: React's, Vue's, Svelte's or more
 * than one. CI's browser steps read the answer, so a change to one framework
 * does not wait for the others' tests.
 *
 * A file that belongs to no list counts for all, so a new shared file is never
 * skipped by mistake. Unit tests, lint, the build and the link check always run.
 *
 * Usage: node scripts/changed-parts.mjs <base commit>
 * Without a base commit, or with one git does not know, it is all. Prints
 * `react=true|false`, and the same for `vue` and `svelte`, for $GITHUB_OUTPUT.
 */
import { execFileSync } from "node:child_process"
import { realpathSync } from "node:fs"
import { fileURLToPath } from "node:url"

/** Text, and lists that the unit tests and the build check. */
const NO_BROWSER = [
  /^[^/]+\.md$/,
  /^(docs|\.agents|\.claude|claude-plugin|\.github\/ISSUE_TEMPLATE)\//,
  /^src\/content\/docs\/changelog\.mdx$/,
  /^src\/data\/(sidebar|frameworks)\.ts$/,
]

/**
 * The files of one framework only. A script that another framework's test
 * imports, such as test-previews.mjs, is in no list.
 */
const OWN = {
  react: [
    /^registry-(base|radix|aria|ui-sdk)\//,
    /^public\/r(-radix|-aria|-ui-sdk)?\//,
    /^src\/registry\/(bases|__tests__)\//,
    /^src\/previews\/(radix|aria|ui-sdk)\//,
    /^src\/content\/docs\/(examples|data-grid|niko-table|getting-started)\//,
    /^src\/components\/benchmark\//,
    /^(registry|tsconfig\.(radix|aria|ui-sdk))\.json$/,
    /^scripts\/(build-registry-variants|test-benchmark|test-grid-perf|test-install-local|test-install-e2e|rewrite-for-base|vite-base-variants)\.mjs$/,
  ],
  vue: [
    /^(registry-vue|public\/r-vue)\//,
    /^src\/(registry|previews|content\/docs|pages|pages\/view)\/vue\//,
    /^src\/components\/markdown\/vue-(preview\/|example-gallery\.)/,
    /^src\/components\/blocks\/VueBlockView\.vue$/,
    /^src\/data\/vue-blocks\.ts$/,
    /^(registry\.vue|tsconfig\.vue)\.json$/,
    /^scripts\/(build-vue-registry|test-install-vue|vite-vue-tree)\.mjs$/,
  ],
  svelte: [
    /^(registry-svelte|public\/r-svelte)\//,
    /^src\/(registry|previews|content\/docs|pages|pages\/view)\/svelte\//,
    /^src\/components\/markdown\/svelte-(preview\/|example-gallery\.)/,
    /^src\/components\/blocks\/svelte-block-view\.astro$/,
    /^src\/data\/svelte-blocks\.ts$/,
    /^(registry\.svelte|tsconfig\.svelte)\.json$/,
    /^scripts\/(build-svelte-registry|test-install-svelte|test-svelte-previews|test-svelte-blocks|test-svelte-drag|test-svelte-scaled-scroll|vite-svelte-tree)\.mjs$/,
  ],
}
const PARTS = /** @type {const} */ (["react", "vue", "svelte"])
const isIn = (list, file) => list.some(pattern => pattern.test(file))

/** @param {string[]} files */
export function changedParts(files) {
  const owners = files
    .filter(file => !isIn(NO_BROWSER, file))
    .map(file => PARTS.find(part => isIn(OWN[part], file)))
  const isNeeded = part => owners.some(owner => !owner || owner === part)
  return {
    react: isNeeded("react"),
    vue: isNeeded("vue"),
    svelte: isNeeded("svelte"),
  }
}

/** @param {string | undefined} base */
export function partsSince(base) {
  try {
    if (!base) throw new Error("no base commit")
    // Both names of a moved file: it left one place and came to another.
    const files = execFileSync(
      "git",
      ["diff", "--name-only", "--no-renames", `${base}...HEAD`],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    )
    return changedParts(files.split("\n").filter(Boolean))
  } catch {
    return { react: true, vue: true, svelte: true }
  }
}

// Node gives this file's real path, also when it is started through a link.
if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === realpathSync(process.argv[1])
) {
  for (const [part, isNeeded] of Object.entries(partsSince(process.argv[2])))
    console.log(`${part}=${isNeeded}`)
}
