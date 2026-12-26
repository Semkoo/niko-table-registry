/**
 * Which browser tests a pull request needs: React's, Vue's or both. CI's browser
 * steps read the answer, so a change to one framework does not wait for the
 * other's tests.
 *
 * A file that belongs to no list counts for both, so a new shared file is never
 * skipped by mistake. Unit tests, lint, the build and the link check always run.
 *
 * Usage: node scripts/changed-parts.mjs <base commit>
 * Without a base commit, or with one git does not know, it is both. Prints `react=true|false` and `vue=true|false`, for $GITHUB_OUTPUT.
 */
import { execFileSync } from "node:child_process"
import { pathToFileURL } from "node:url"

/** Text, and lists that the unit tests and the build check. */
const NO_BROWSER = [
  /^[^/]+\.md$/,
  /^(docs|\.agents|\.claude|claude-plugin|\.github\/ISSUE_TEMPLATE)\//,
  /^src\/content\/docs\/changelog\.mdx$/,
  /^src\/data\/(sidebar|frameworks)\.ts$/,
]

const VUE = [
  /^(registry-vue|public\/r-vue)\//,
  /^src\/(registry|previews|content\/docs|pages|pages\/view)\/vue\//,
  /^src\/components\/markdown\/vue-preview\//,
  /^src\/components\/blocks\/VueBlockView\.vue$/,
  /^src\/data\/vue-blocks\.ts$/,
  /^(registry\.vue|tsconfig\.vue)\.json$/,
  /^scripts\/(build-vue-registry|test-install-vue|test-vue-blocks|test-vue-previews|vite-vue-tree)\.mjs$/,
]

// Not test-previews.mjs and test-a11y.mjs: the Vue browser test uses parts of them.
const REACT = [
  /^registry-(base|radix|aria|ui-sdk)\//,
  /^public\/r(-radix|-aria|-ui-sdk)?\//,
  /^src\/registry\/(bases|__tests__)\//,
  /^src\/previews\/(radix|aria|ui-sdk)\//,
  /^src\/content\/docs\/(examples|data-grid|niko-table|getting-started)\//,
  /^src\/components\/benchmark\//,
  /^(registry|tsconfig\.(radix|aria|ui-sdk))\.json$/,
  /^scripts\/(build-registry-variants|test-benchmark|test-scaled-scroll|test-grid-perf|test-install-local|test-install-e2e|rewrite-for-base|vite-base-variants)\.mjs$/,
]

const isIn = (list, file) => list.some(pattern => pattern.test(file))

/** @param {string[]} files */
export function changedParts(files) {
  const rest = files.filter(file => !isIn(NO_BROWSER, file))
  return {
    react: rest.some(file => !isIn(VUE, file)),
    vue: rest.some(file => !isIn(REACT, file)),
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
    return { react: true, vue: true }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  for (const [part, isNeeded] of Object.entries(partsSince(process.argv[2])))
    console.log(`${part}=${isNeeded}`)
}
