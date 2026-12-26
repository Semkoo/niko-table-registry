#!/usr/bin/env node
/**
 * Indexing check over the built site (dist/), no network.
 *
 * Fails when something would show up in Search Console as "Page with
 * redirect", "Not found (404)", "Excluded by noindex" or "Blocked by
 * robots.txt" for a page we want indexed:
 *
 * - every internal <a href> on every page (and every link in llms.txt, and
 *   every search result) lands on a built page in one request: no trailing
 *   slash, no 404, no _redirects hit, no 308 from a ".html";
 * - every sitemap URL is a built page, self-canonical, not noindex, not
 *   disallowed by robots.txt, with a unique title and description, a
 *   <lastmod> (no one date on more than half of them), and a line in llms.txt;
 * - registry JSON is allowed by robots.txt and noindex by _headers;
 * - every _redirects target is a built page (one hop, no chains), within
 *   Cloudflare's limits of 2000 static and 100 dynamic rules;
 * - every old URL Search Console has seen, and every page's old "/page/" and
 *   "/page.html" form, lands on a live page in one hop;
 * - every page's JSON-LD is one @graph whose @id references resolve inside
 *   it, with a breadcrumb from Home to the page and no repeated or # URLs.
 * - every local <img> exists and has alt, width and height, and every block
 *   page shows a screenshot (its live preview is a noindex iframe).
 *
 * Models Cloudflare Pages: _redirects rules run before static files; a page
 * built as foo.html is served at /foo, and /foo.html and /foo/ answer 308 to
 * /foo; a page built as foo/index.html is served at /foo/ and /foo answers 308
 * to /foo/.
 *
 * Usage: pnpm build && pnpm test:seo
 */

import assert from "node:assert/strict"
import { readFileSync, readdirSync, statSync } from "node:fs"
import { join, relative, sep } from "node:path"
import { fileURLToPath } from "node:url"
import { gunzipSync } from "node:zlib"
import { JSDOM } from "jsdom"

const ORIGIN = "https://niko-table.com"
// Meta description length: aim for 110-155 when writing one.
const DESCRIPTION_MIN = 70
const DESCRIPTION_MAX = 160
const dist = fileURLToPath(new URL("../dist/", import.meta.url))

// Every docs path the site has ever had, plus the section roots Google probes
// by trimming URLs. Each must reach a live page in one hop, with or without the
// trailing slash. Add a page here when it moves. ("//" -> "/" is a Cloudflare
// dashboard rule, outside _redirects.)
const EXAMPLES =
  "advanced-inline-table advanced-nuqs-table advanced-table aside-table basic-table column-pinning-table faceted-filter-table row-expansion-table row-selection-table search-table server-side-nuqs-table server-side-table simple-table tree-table virtualization-table"
const OVERVIEW = "components config core filters hooks lib types"
  .split(" ")
  .map(page => `overview/${page}`)
  .join(" ")
const OLD_PAGES = {
  "": "getting-started niko-table niko-table/overview data-grid data-grid/overview data-table niko-data-table niko-tables examples/all-features-grid",
  "niko-table": `${EXAMPLES} column-dnd-table row-dnd-table`,
  "data-table": `${EXAMPLES} components data-table introduction`,
  "niko-data-table": `${EXAMPLES} components introduction overview ${OVERVIEW}`,
  "niko-tables": `${EXAMPLES} components introduction overview ${OVERVIEW}`,
}
const LEGACY_URLS = Object.entries(OLD_PAGES).flatMap(([section, pages]) =>
  pages.split(" ").flatMap(page => {
    const path = section ? `/${section}/${page}` : `/${page}`
    return [path, `${path}/`]
  }),
)

// The most sitemap URLs that may share one <lastmod>.
const MAX_SHARED_LASTMOD = 0.5

// Registry output: fetchable (not in robots.txt) but noindex (public/_headers).
const REGISTRY_DIRS = [
  "/r/",
  "/r-radix/",
  "/r-aria/",
  "/r-ui-sdk/",
  "/r-vue/",
  "/r-svelte/",
  "/manual-install/",
]

const errors = []
const fail = msg => errors.push(msg)

// ---------- _redirects (Cloudflare Pages syntax) ----------

function parseRedirects(text) {
  return text
    .split("\n")
    .map(line => line.trim())
    .filter(line => line && !line.startsWith("#"))
    .map(line => {
      const [from, to, status = "302"] = line.split(/\s+/)
      return { from, to, status: Number(status) }
    })
}

/** Returns the rule's destination for `path`, or null when it does not match. */
function matchRule(rule, path) {
  const names = []
  const pattern = rule.from
    .split("/")
    .map(seg => {
      if (seg === "*") return (names.push("splat"), "(.*)")
      if (seg.startsWith(":")) return (names.push(seg.slice(1)), "([^/]+)")
      return seg.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    })
    .join("/")
  const m = new RegExp(`^${pattern}$`).exec(path)
  if (!m) return null
  return names.reduce(
    (to, name, i) => to.replaceAll(`:${name}`, m[i + 1]),
    rule.to,
  )
}

function findRule(rules, path) {
  for (const rule of rules) {
    const to = matchRule(rule, path)
    if (to !== null) return { ...rule, to }
  }
  return null
}

// Self-check of the matcher against the shapes used in public/_redirects.
{
  const rules = parseRedirects(
    "/a /b/ 301\n/x/* /y/:splat 301\n/r/:style/:name /r/:name 200",
  )
  assert.equal(findRule(rules, "/a")?.to, "/b/")
  assert.equal(findRule(rules, "/a/"), null)
  assert.equal(findRule(rules, "/x/foo/")?.to, "/y/foo/")
  assert.equal(findRule(rules, "/r/new-york/t.json")?.to, "/r/t.json")
  assert.equal(findRule(rules, "/r/t.json"), null)
}

// ---------- built files ----------

function walk(dir) {
  return readdirSync(dir).flatMap(name => {
    const full = join(dir, name)
    return statSync(full).isDirectory() ? walk(full) : [full]
  })
}

const files = new Set(
  walk(dist).map(f => "/" + relative(dist, f).split(sep).join("/")),
)
const rules = parseRedirects(readFileSync(join(dist, "_redirects"), "utf8"))

/**
 * What Cloudflare Pages answers for `path` (no query, no hash):
 * { status: 200 } | { status: 3xx, to } | { status: 404 }.
 */
function resolve(path) {
  const rule = findRule(rules, path)
  if (rule && rule.status !== 200) return { status: rule.status, to: rule.to }
  const target = rule ? rule.to : path
  if (target === "/") return { status: 200 }
  if (target.endsWith("/")) {
    if (files.has(`${target}index.html`)) return { status: 200 }
    if (files.has(`${target.slice(0, -1)}.html`))
      return { status: 308, to: target.slice(0, -1) }
    return { status: 404 }
  }
  if (target.endsWith(".html"))
    return files.has(target)
      ? { status: 308, to: target.slice(0, -".html".length) }
      : { status: 404 }
  if (files.has(`${target}.html`)) return { status: 200 }
  if (files.has(`${target}/index.html`))
    return { status: 308, to: `${target}/` }
  if (files.has(target)) return { status: 200 }
  return { status: 404 }
}

/** The site path of `href` seen from `fromPath`, or null when it is off-site. */
function internalPath(href, fromPath) {
  if (!href || /^(mailto|tel|javascript|data):/i.test(href)) return null
  const url = new URL(href, ORIGIN + fromPath)
  if (url.origin !== ORIGIN) return null
  return decodeURI(url.pathname)
}

function describe(res) {
  return res.status === 404 ? "404" : `${res.status} to ${res.to}`
}

// ---------- robots.txt ----------

// shortcut: plain path prefixes in the `User-agent: *` group only (no `*`/`$`
// wildcards, no Allow precedence); upgrade if robots.txt grows those.
const disallowed = readFileSync(join(dist, "robots.txt"), "utf8")
  .split("\n")
  .map(line => /^Disallow:\s*(\S+)/i.exec(line.trim())?.[1])
  .filter(Boolean)

const headers = readFileSync(join(dist, "_headers"), "utf8")
for (const dir of REGISTRY_DIRS) {
  if (disallowed.some(prefix => dir.startsWith(prefix)))
    fail(`robots.txt: ${dir} is disallowed, agents cannot fetch the registry`)
  if (!new RegExp(`^${dir}\\*\\n\\s+X-Robots-Tag: noindex`, "m").test(headers))
    fail(`_headers: ${dir}* has no X-Robots-Tag: noindex`)
}

// ---------- structured data ----------

/** Every {"@id": …} reference in a JSON-LD value. */
function idRefs(value) {
  if (Array.isArray(value)) return value.flatMap(idRefs)
  if (value === null || typeof value !== "object") return []
  const own =
    Object.keys(value).length === 1 && typeof value["@id"] === "string"
      ? [value["@id"]]
      : []
  return [...own, ...Object.values(value).flatMap(idRefs)]
}

/**
 * One @graph per page whose @id references all resolve inside it, and a
 * BreadcrumbList that starts at Home, ends at the page, and has no fragment
 * or repeated URLs.
 */
function checkJsonLd(path, data) {
  const graph = data["@graph"]
  if (!Array.isArray(graph)) return fail(`${path}: JSON-LD has no @graph`)
  const ids = new Set(graph.map(node => node["@id"]).filter(Boolean))
  for (const ref of idRefs(graph))
    if (!ids.has(ref)) fail(`${path}: JSON-LD @id ${ref} is not in the graph`)
  for (const list of graph.filter(node => node["@type"] === "BreadcrumbList")) {
    const items = list.itemListElement.map(crumb => crumb.item)
    if (items[0] !== `${ORIGIN}/`)
      fail(`${path}: breadcrumb starts at ${items[0]}, not home`)
    if (items.at(-1) !== `${ORIGIN}${path}`)
      fail(`${path}: breadcrumb ends at ${items.at(-1)}, not the page`)
    if (new Set(items).size !== items.length)
      fail(`${path}: breadcrumb repeats a URL`)
    for (const item of items)
      if (item.includes("#")) fail(`${path}: breadcrumb item ${item} has a #`)
  }
}

/**
 * FAQ rich results must match what a reader sees: every question in the
 * FAQPage is a heading in .faq on the page, and every such heading is in it.
 */
function checkFaq(path, data, document) {
  for (const node of data["@graph"] ?? []) {
    if (node["@type"] !== "FAQPage") continue
    const inSchema = node.mainEntity.map(q => q.name).sort()
    const onPage = [...document.querySelectorAll(".faq h2")]
      .map(h => h.textContent.trim())
      .sort()
    if (JSON.stringify(inSchema) !== JSON.stringify(onPage))
      fail(`${path}: FAQPage questions do not match the page's FAQ headings`)
    for (const q of node.mainEntity)
      if (!q.acceptedAnswer?.text)
        fail(`${path}: FAQ "${q.name}" has no answer text`)
  }
}

// ---------- pages: links, canonical, noindex ----------

const pages = new Map() // path -> { canonical, noindex, title, description }

for (const file of files) {
  if (!file.endsWith(".html")) continue
  const path = file.replace(/(\/index)?\.html$/, "") || "/"
  const { document } = new JSDOM(readFileSync(join(dist, file), "utf8")).window
  const robots =
    document.querySelector('meta[name="robots"]')?.getAttribute("content") ?? ""
  pages.set(path, {
    canonical: document
      .querySelector('link[rel="canonical"]')
      ?.getAttribute("href"),
    noindex: /noindex/i.test(robots),
    title: document.title,
    description: document
      .querySelector('meta[name="description"]')
      ?.getAttribute("content"),
  })
  const hrefs = [...document.querySelectorAll("a[href]")].map(a =>
    a.getAttribute("href"),
  )
  // Page URLs in og:url and structured data (breadcrumbs) count as links too.
  const ogUrl = document
    .querySelector('meta[property="og:url"]')
    ?.getAttribute("content")
  if (ogUrl) hrefs.push(ogUrl)
  const scripts = document.querySelectorAll(
    'script[type="application/ld+json"]',
  )
  for (const script of scripts) {
    try {
      const data = JSON.parse(script.textContent, (key, value) => {
        if ((key === "url" || key === "item") && typeof value === "string")
          hrefs.push(value)
        return value
      })
      checkJsonLd(path, data)
      checkFaq(path, data, document)
    } catch (e) {
      fail(`${path}: JSON-LD does not parse (${e.message})`)
    }
  }
  if (scripts.length !== 1 && !/noindex/i.test(robots))
    fail(`${path}: ${scripts.length} JSON-LD blocks, expected one @graph`)
  // Local images: the file exists, with alt text and a size (no layout shift).
  for (const img of document.querySelectorAll("img[src^='/']")) {
    const src = img.getAttribute("src")
    if (!files.has(src)) fail(`${path}: image ${src} is missing`)
    // alt="" is right for a decorative image (the header logo beside the name).
    if (!img.hasAttribute("alt")) fail(`${path}: image ${src} has no alt`)
    if (!img.getAttribute("width") || !img.getAttribute("height"))
      fail(`${path}: image ${src} has no width and height`)
  }
  // Block previews live in a noindex iframe: the page needs its own picture.
  if (/^\/blocks\/[^/]+$/.test(path)) {
    // One per site theme (light-only / dark-only in global.css).
    for (const theme of ["light", "dark"])
      if (!document.querySelector(`main img.${theme}-only[loading=lazy]`))
        fail(`${path}: block page has no ${theme} screenshot`)
  }
  for (const href of hrefs) {
    const target = internalPath(href, path)
    if (target === null) continue
    if (target !== "/" && target.endsWith("/"))
      fail(`${path}: link ${href} ends with a slash`)
    const res = resolve(target)
    if (res.status !== 200)
      fail(`${path}: link ${href} answers ${describe(res)}`)
  }
}

const llmsLinks = new Set()
for (const [, href] of readFileSync(join(dist, "llms.txt"), "utf8").matchAll(
  /\]\((\S+?)\)/g,
)) {
  llmsLinks.add(href)
  const target = internalPath(href, "/")
  if (target === null) continue
  if (target !== "/" && target.endsWith("/"))
    fail(`llms.txt: link ${href} ends with a slash`)
  const res = resolve(target)
  if (res.status !== 200)
    fail(`llms.txt: link ${href} answers ${describe(res)}`)
}

// Search results link to the page URL in each Pagefind fragment.
const fragmentDir = join(dist, "pagefind/fragment")
for (const name of readdirSync(fragmentDir)) {
  const text = gunzipSync(readFileSync(join(fragmentDir, name))).toString()
  const { url } = JSON.parse(text.slice(text.indexOf("{")))
  const res = resolve(url)
  if (res.status !== 200)
    fail(`search index: result ${url} answers ${describe(res)}`)
}

// ---------- sitemap ----------

const locs = xml => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1])
const sitemapUrls = locs(
  readFileSync(join(dist, "sitemap-index.xml"), "utf8"),
).flatMap(url => locs(readFileSync(join(dist, new URL(url).pathname), "utf8")))
if (sitemapUrls.length === 0) fail("sitemap: no URLs")

const seenTitle = new Map()
const seenDescription = new Map()
for (const url of sitemapUrls) {
  const { origin, pathname } = new URL(url)
  if (origin !== ORIGIN) {
    fail(`sitemap: ${url} is not on ${ORIGIN}`)
    continue
  }
  const res = resolve(pathname)
  if (res.status !== 200) {
    fail(`sitemap: ${url} answers ${describe(res)}`)
    continue
  }
  const page = pages.get(pathname)
  if (!page) {
    fail(`sitemap: ${url} is not an HTML page`)
    continue
  }
  if (page.canonical !== url)
    fail(`sitemap: ${url} has canonical ${page.canonical}`)
  if (page.noindex) fail(`sitemap: ${url} is noindex`)
  if (disallowed.some(prefix => pathname.startsWith(prefix)))
    fail(`sitemap: ${url} is disallowed by robots.txt`)
  if (seenTitle.has(page.title))
    fail(`sitemap: ${url} has the same title as ${seenTitle.get(page.title)}`)
  seenTitle.set(page.title, url)
  const length = page.description?.length ?? 0
  if (length && (length < DESCRIPTION_MIN || length > DESCRIPTION_MAX))
    fail(
      `sitemap: ${url} description is ${length} characters, keep it ${DESCRIPTION_MIN}-${DESCRIPTION_MAX}`,
    )
  if (!page.description) fail(`sitemap: ${url} has no meta description`)
  else if (seenDescription.has(page.description))
    fail(
      `sitemap: ${url} has the same description as ${seenDescription.get(page.description)}`,
    )
  seenDescription.set(page.description, url)
}

// Every URL has a <lastmod> (git history, scripts/sitemap-lastmod.mjs), and no
// one date covers most pages: Google ignores lastmod that is uniformly wrong.
const lastmods = readFileSync(join(dist, "sitemap-index.xml"), "utf8")
  .match(/<loc>[^<]+<\/loc>/g)
  .flatMap(loc =>
    [
      ...readFileSync(
        join(dist, new URL(loc.slice(5, -6)).pathname),
        "utf8",
      ).matchAll(/<url>(.*?)<\/url>/gs),
    ].map(([, entry]) => ({
      url: /<loc>([^<]+)<\/loc>/.exec(entry)?.[1],
      lastmod: /<lastmod>([^<]+)<\/lastmod>/.exec(entry)?.[1],
    })),
  )
const lastmodCount = new Map()
for (const { url, lastmod } of lastmods) {
  if (!lastmod) fail(`sitemap: ${url} has no <lastmod>`)
  else lastmodCount.set(lastmod, (lastmodCount.get(lastmod) ?? 0) + 1)
}
for (const [lastmod, count] of lastmodCount)
  if (count > lastmods.length * MAX_SHARED_LASTMOD)
    fail(
      `sitemap: ${count} of ${lastmods.length} URLs share <lastmod> ${lastmod}`,
    )

// Every sitemap page is listed in llms.txt.
for (const url of sitemapUrls)
  if (!llmsLinks.has(url)) fail(`llms.txt: ${url} from the sitemap is missing`)

// Every indexable page belongs in the sitemap.
const inSitemap = new Set(sitemapUrls.map(url => new URL(url).pathname))
for (const [path, page] of pages) {
  if (page.noindex || resolve(path).status !== 200) continue
  if (!inSitemap.has(path)) fail(`sitemap: missing indexable page ${path}`)
}

// ---------- _redirects targets and legacy URLs ----------

for (const rule of rules) {
  if (rule.status === 200 || rule.to.includes(":")) continue
  const res = resolve(rule.to)
  if (res.status !== 200)
    fail(
      `_redirects: ${rule.from} goes to ${rule.to}, which answers ${describe(res)}`,
    )
}

// Cloudflare counts every rule from the first dynamic one as dynamic, and
// skips the rest of the file past 100 of them.
const firstDynamic = rules.findIndex(rule => /[:*]/.test(rule.from))
const dynamic = firstDynamic === -1 ? 0 : rules.length - firstDynamic
if (dynamic > 100)
  fail(
    `_redirects: ${dynamic} rules from the first dynamic one, Cloudflare allows 100`,
  )
if (rules.length - dynamic > 2000)
  fail(
    `_redirects: ${rules.length - dynamic} static rules, Cloudflare allows 2000`,
  )

// The slash and .html forms of every page (the slash form was canonical
// until the site dropped trailing slashes).
for (const path of pages.keys())
  if (path !== "/" && resolve(path).status === 200)
    LEGACY_URLS.push(`${path}/`, `${path}.html`)

for (const path of LEGACY_URLS) {
  const first = resolve(path)
  if (first.status === 200) continue
  if (first.status === 404) {
    fail(`old URL ${path} answers 404`)
    continue
  }
  const second = resolve(first.to)
  if (second.status !== 200)
    fail(
      `old URL ${path} goes to ${first.to}, which answers ${describe(second)}`,
    )
}

if (errors.length > 0) {
  console.error(`SEO check: ${errors.length} problem(s)\n`)
  for (const e of errors) console.error(`  ✗ ${e}`)
  process.exit(1)
}
console.log(
  `SEO check: ${pages.size} pages, ${sitemapUrls.length} sitemap URLs, ${rules.length} redirect rules, ${LEGACY_URLS.length} old URLs: all good`,
)
