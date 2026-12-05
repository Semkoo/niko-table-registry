import { execFileSync } from "node:child_process"
import { readLastmod } from "../../scripts/sitemap-lastmod.mjs"

export type PageDates = { published: string; modified: string }

/**
 * First and last commit date of every docs page, by URL path
 * ("/examples/basic-table"), from `git log --format=%cI --name-only` output
 * (newest commit first).
 */
export function parseDocsLog(log: string): Map<string, PageDates> {
  const dates = new Map<string, PageDates>()
  let date = ""
  for (const line of log.split("\n")) {
    if (/^\d{4}-/.test(line)) date = line
    else if (line.startsWith("src/content/docs/")) {
      const path =
        line
          .replace(/^src\/content\/docs\//, "/")
          .replace(/\/?(index)?\.mdx?$/, "") || "/"
      const seen = dates.get(path)
      // Older commits come later: each one moves the published date back.
      dates.set(path, { published: date, modified: seen?.modified ?? date })
    }
  }
  return dates
}

/**
 * Docs page dates from git, for the sitemap's <lastmod> and the JSON-LD
 * datePublished / dateModified. Empty when git history is missing or shallow,
 * where every page would get the same (wrong) date.
 */
export function readDocsDates(): Map<string, PageDates> {
  try {
    const git = (...args: string[]) =>
      execFileSync("git", args, { encoding: "utf8" }).trim()
    if (git("rev-parse", "--is-shallow-repository") !== "false")
      return new Map()
    return parseDocsLog(
      git("log", "--format=%cI", "--name-only", "--", "src/content/docs"),
    )
  } catch {
    // No git (e.g. a tarball build): leave the dates out.
    return new Map()
  }
}

/**
 * Use the sitemap's <lastmod> (which skips mass-edit commits) as dateModified,
 * so the JSON-LD and the sitemap never disagree.
 */
export function withSitemapModified(
  dates: Map<string, PageDates>,
  lastmod: Map<string, string>,
): Map<string, PageDates> {
  return new Map(
    [...dates].map(([path, d]) => [
      path,
      { ...d, modified: lastmod.get(path) ?? d.modified },
    ]),
  )
}

let cached: Map<string, PageDates> | undefined
/** Page dates, read once per build rather than once per page. */
export const docsDates = () =>
  (cached ??= withSitemapModified(readDocsDates(), readLastmod()))
