/**
 * Astro integration for URLs without a trailing slash (/examples/basic-table).
 * Pages build to flat files (examples/basic-table.html), so after the build:
 *
 * - puts a "/page/ /page 301" and "/page.html /page 301" rule for every page
 *   at the top of dist/_redirects, so each old form reaches the page in one
 *   hop (Cloudflare Pages would answer them with its own 308). At the top
 *   because Cloudflare counts every rule after the first dynamic one toward
 *   its limit of 100 dynamic rules. Pages already redirected in
 *   public/_redirects keep their rule;
 * - drops ".html" from the search index's page URLs (Pagefind names a page by
 *   its file). List it after Starlight, whose Pagefind step runs first.
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs"
import { gunzipSync, gzipSync } from "node:zlib"

const FRAGMENT_HEADER = "pagefind_dcd"

/** @returns {import("astro").AstroIntegration} */
export function cleanUrls() {
  return {
    name: "clean-urls",
    hooks: {
      "astro:build:done": ({ dir, pages }) => {
        writeRedirects(dir, pages)
        cleanSearchIndex(dir)
      },
    },
  }
}

function writeRedirects(dir, pages) {
  const file = new URL("_redirects", dir)
  const text = readFileSync(file, "utf8")
  const taken = new Set(
    text.split("\n").map(line => line.trim().split(/\s+/)[0]),
  )
  const rules = pages
    .map(({ pathname }) => `/${pathname.replace(/^\/+|\/+$/g, "")}`)
    .filter(path => path !== "/404" && !taken.has(path))
    .flatMap(path =>
      path === "/"
        ? [["/index.html", "/"]]
        : [
            [`${path}/`, path],
            [`${path}.html`, path],
          ],
    )
    .filter(([from]) => !taken.has(from))
    .map(([from, to]) => `${from} ${to} 301`)
    .sort()
  writeFileSync(
    file,
    `# Generated at build (scripts/clean-urls.mjs): trailing slash and .html -> page.\n${rules.join("\n")}\n\n${text}`,
  )
}

function cleanSearchIndex(dir) {
  const fragments = new URL("pagefind/fragment/", dir)
  for (const name of readdirSync(fragments)) {
    const file = new URL(name, fragments)
    const text = gunzipSync(readFileSync(file)).toString()
    if (!text.startsWith(FRAGMENT_HEADER))
      throw new Error(`clean-urls: unknown Pagefind fragment format in ${name}`)
    const fragment = JSON.parse(text.slice(FRAGMENT_HEADER.length))
    fragment.url = fragment.url.replace(/\.html$/, "")
    writeFileSync(file, gzipSync(FRAGMENT_HEADER + JSON.stringify(fragment)))
  }
}
