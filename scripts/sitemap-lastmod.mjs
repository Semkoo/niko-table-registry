/**
 * Last content change of every page, by URL path ("/examples/basic-table"),
 * for the sitemap's <lastmod>. Read from git history at build time.
 *
 * - A shallow clone (CI, Cloudflare Pages) is deepened first; without history
 *   every page would get the same (wrong) date, so on failure the map is empty
 *   and <lastmod> is left out.
 * - Docs pages map to src/content/docs, the blocks galleries to their page and
 *   data, each block page to its registry source.
 * - Commits that touch more than MASS_EDIT_PAGES pages are mechanical sweeps
 *   (a URL format change, a rename, a copy pass over every page). Counting them
 *   would stamp most pages with one date, and Google stops trusting lastmod
 *   that is uniformly wrong. A page uses its newest commit that is not a sweep,
 *   and falls back to its newest commit only when every commit was a sweep.
 */
import { execFileSync } from "node:child_process"

export const MASS_EDIT_PAGES = 20

const SOURCES = [
  "src/content/docs",
  "src/pages/blocks.astro",
  "src/pages/ask.astro",
  "src/components/docs-chat",
  "src/lib/docs-chat",
  "src/data/blocks.ts",
  "src/registry/bases/base/blocks",
  "src/pages/vue/blocks.astro",
  "src/registry/vue/blocks",
  "src/pages/svelte/blocks.astro",
  "src/registry/svelte/blocks",
]

/** The page path a source file renders, or null. */
export function pageForFile(file) {
  const doc = /^src\/content\/docs\/(.+?)(?:\/?index)?\.mdx?$/.exec(file)
  if (doc) return `/${doc[1] === "index" ? "" : doc[1]}`
  if (file === "src/pages/blocks.astro" || file === "src/data/blocks.ts")
    return "/blocks"
  if (
    file === "src/pages/ask.astro" ||
    file.startsWith("src/components/docs-chat/") ||
    file.startsWith("src/lib/docs-chat/")
  )
    return "/ask"
  const block = /^src\/registry\/bases\/base\/blocks\/([^/]+)\//.exec(file)
  if (block) return `/blocks/${block[1]}`
  const gallery = /^src\/pages\/(vue|svelte)\/blocks\.astro$/.exec(file)
  if (gallery) return `/${gallery[1]}/blocks`
  const other = /^src\/registry\/(vue|svelte)\/blocks\/([^/]+)\//.exec(file)
  if (other) return `/${other[1]}/blocks/${other[2]}`
  return null
}

/**
 * Parses `git log --format=@%cI --name-only` output (newest first) into
 * Map<pagePath, isoDate>.
 */
export function lastmodFromLog(log) {
  const commits = []
  for (const line of log.split("\n")) {
    if (line.startsWith("@"))
      commits.push({ date: line.slice(1), pages: new Set() })
    else if (line && commits.length) {
      const page = pageForFile(line)
      if (page) commits.at(-1).pages.add(page)
    }
  }
  const newest = new Map()
  const newestContent = new Map()
  for (const { date, pages } of commits) {
    const sweep = pages.size > MASS_EDIT_PAGES
    for (const page of pages) {
      if (!newest.has(page)) newest.set(page, date)
      if (!sweep && !newestContent.has(page)) newestContent.set(page, date)
    }
  }
  return new Map(
    [...newest].map(([page, date]) => [page, newestContent.get(page) ?? date]),
  )
}

export function readLastmod() {
  try {
    const git = (...args) =>
      execFileSync("git", args, { encoding: "utf8" }).trim()
    if (git("rev-parse", "--is-shallow-repository") !== "false")
      git("fetch", "--unshallow", "--quiet")
    // --cc: also files that only a merge commit added or changed.
    return lastmodFromLog(
      git("log", "--format=@%cI", "--name-only", "--cc", "--", ...SOURCES),
    )
  } catch {
    // No git (e.g. a tarball build) or no remote to deepen from.
    return new Map()
  }
}
