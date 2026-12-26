#!/usr/bin/env node
/**
 * Build `dist/ai-bundle.json`: one static file the in-browser docs assistant
 * loads. Static hosting (Cloudflare Pages) only, no server.
 *
 * Inputs
 *   1. .agents/skills/<name>/SKILL.md      (frontmatter + body)
 *   2. src/content/docs/**.mdx             (split by headings, MDX noise removed)
 *   3. src/registry/bases/base/examples/niko-table/<demo>.tsx (real imports)
 *
 * Run after `astro build` (it writes into dist/). Fails over MAX_BYTES.
 */

import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs"
import { basename, dirname, join, relative } from "node:path"
import { fileURLToPath } from "node:url"
import { usesAriaShapedUi } from "./code-by-base.mjs"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const SKILLS_DIR = join(root, ".agents", "skills")
const NOT_REACT = ["niko-table-vue", "niko-table-svelte"] // answers are React
const DOCS_DIR = join(root, "src", "content", "docs")
const EXAMPLES_DIR = join(
  root,
  "src",
  "registry",
  "bases",
  "base",
  "examples",
  "niko-table",
)

const SOURCE_DIR = join(root, "src", "registry", "bases", "base", "niko-table")

// ~75 KB gzipped. The API reference tables alone are ~120 KB; the file loads
// only when the assistant opens, beside a ~1 GB model.
export const MAX_BYTES = 400_000
const CHUNK_CHARS = 2400 // ~600 tokens
const SNIPPET_MAX_CHARS = 1800
const EXAMPLE_PAGE_CHUNKS = 2 // intro + install; the code is in `examples`
const CODE_BLOCK_MAX_CHARS = 700 // longer fences repeat an example; the examples list has them
const SKIP_DOCS = [
  /^changelog$/,
  /^privacy-policy$/,
  /^contributing\//,
  /^index$/,
  /\/introduction$/, // marketing prose
  /^getting-started\/skills$/,
  /^getting-started\/manual-install/, // whole source files
  /^(vue|svelte)(\/|$)/, // answers are React
  /^niko-table\/overview\/(lib|hooks)$/, // internals, not what users ask about
]

const walk = dir =>
  readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  )

/** `---\nkey: value\n---\nbody` -> { data, body }. Handles `>-` folded values. */
export function parseFrontmatter(src) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/)
  if (!m) return { data: {}, body: src }
  const data = {}
  let key = null
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^([\w-]+):\s*(.*)$/)
    if (kv) {
      key = kv[1]
      data[key] = /^[>|][-+]?$/.test(kv[2])
        ? ""
        : kv[2].replace(/^"(.*)"$/, "$1")
    } else if (key) data[key] = `${data[key]} ${line.trim()}`.trim()
  }
  return { data, body: m[2] }
}

/** Run `fn` on the prose outside fenced code blocks only. */
function outsideFences(text, fn) {
  return text
    .split(/(^```[\s\S]*?^```$)/m)
    .map((part, i) => (i % 2 ? part : fn(part)))
    .join("")
}

/** Remove MDX imports and components; keep prose, code and install commands. */
export function cleanMdx(body) {
  const components = new Set()
  body = body.replace(/^```[^\n]*\n([\s\S]*?)^```$/gm, (fence, code) =>
    code.length > CODE_BLOCK_MAX_CHARS
      ? "[long code omitted: see the example page]"
      : fence,
  )
  return outsideFences(body, text => {
    for (const m of text.matchAll(
      /^import\s+(.+?)\s+from\s+["'][^"']+["']\s*$/gm,
    )) {
      for (const name of m[1].replace(/[{}]/g, "").split(","))
        components.add(name.trim())
    }
    let out = text.replace(/^import\s.+$/gm, "").replace(/^export\s.+$/gm, "")
    // Install command, as a runnable line.
    out = out.replace(
      /<CliCommandCode\b[^>]*?command="([^"]+)"[^>]*\/>/g,
      (_, c) => `\n\`\`\`bash\nnpx ${c}\n\`\`\`\n`,
    )
    // Live demo -> a marker the assistant can pair with the examples list.
    out = out.replace(
      /<CodePreview\b[^>]*?demo="([^"]+)"[^>]*\/>/g,
      (_, d) => `[example: ${d}]`,
    )
    out = out
      .replace(/<div className="not-content[\s\S]*?<\/div>/g, "") // link buttons
      .replace(/<\/?(div|figure|figcaption|span|section)\b[^>]*>/g, "")
      .replace(/^ *\n/gm, "\n")
    for (const name of components) {
      if (!/^[A-Z]/.test(name)) continue
      out = out.replace(new RegExp(`</?${name}\\b[^>]*>`, "g"), "")
    }
    return out
  })
    .replace(/^(```\w+) .*$/gm, "$1") // fence meta (showLineNumbers, title=...)
    .replace(/^\|.*\|$/gm, row =>
      row.replace(/\s{2,}/g, " ").replace(/-{3,}/g, "---"),
    ) // prettier pads tables
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

/**
 * The part of an example a model needs: its imports (the real file paths) and
 * the JSX the component returns. Mock data and column code stay out.
 */
/** One line if it fits in 80 columns, else one name per line, so answers do not show a 300-character import. */
export function formatImport(line) {
  const m = line.match(/^(import (?:type )?)\{ (.*) \} (from ".*")$/)
  if (!m || line.length <= 80) return line
  const names = m[2]
    .split(",")
    .map(n => n.trim())
    .filter(Boolean)
  return `${m[1]}{\n${names.map(n => `  ${n},`).join("\n")}\n} ${m[3]}`
}

export function exampleSnippet(code) {
  const imports = [...code.matchAll(/^import\s[\s\S]*?\sfrom\s"[^"]+"/gm)]
    .map(m => formatImport(m[0].replace(/\s+/g, " ").replace(/, }/, " }")))
    .filter(l => l.includes("@/components/niko-table/") || l.includes("nuqs"))
  // The component's own JSX is the longest `return (` block; wrappers are short.
  const lines = code.split("\n")
  let best = ""
  lines.forEach((l, start) => {
    if (l !== "  return (") return
    const end = lines.findIndex((x, i) => i > start && x === "  )")
    const jsx = lines.slice(start, end < 0 ? undefined : end + 1).join("\n")
    if (jsx.length > best.length) best = jsx
  })
  if (!best) return ""
  const out = `${imports.join("\n")}\n\n${best}`
  return out.length > SNIPPET_MAX_CHARS
    ? `${out.slice(0, out.lastIndexOf("\n", SNIPPET_MAX_CHARS))}\n  // ...`
    : out
}

/** Split into blank-line blocks, never inside a code fence. */
function blocks(text) {
  const out = []
  let cur = []
  let fenced = false
  for (const line of text.split("\n")) {
    if (line.startsWith("```")) fenced = !fenced
    if (!fenced && line === "" && !line.startsWith("```")) {
      if (cur.length) out.push(cur.join("\n"))
      cur = []
    } else cur.push(line)
  }
  if (cur.length) out.push(cur.join("\n"))
  return out
}

/** Chunk by ## / ### headings, then by size, so each chunk stands alone. */
export function chunkDoc(body, max = CHUNK_CHARS) {
  const sections = []
  let heading = ""
  let buf = []
  let fenced = false
  const flush = () => {
    const text = buf.join("\n").trim()
    if (text) sections.push({ heading, text })
    buf = []
  }
  for (const line of body.split("\n")) {
    if (line.startsWith("```")) fenced = !fenced
    const h = !fenced && line.match(/^#{2,3}\s+(.*)$/)
    if (h) {
      flush()
      // Shown as plain text: a link keeps its label, code loses its backticks.
      heading = h[1]
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replaceAll("`", "")
        .trim()
    } else buf.push(line)
  }
  flush()
  const chunks = []
  for (const s of sections) {
    let cur = ""
    for (const b of blocks(s.text)) {
      if (cur && cur.length + b.length + 2 > max) {
        chunks.push({ heading: s.heading, text: cur })
        cur = b
      } else cur = cur ? `${cur}\n\n${b}` : b
    }
    if (cur) chunks.push({ heading: s.heading, text: cur })
  }
  return chunks
}

/** Every exported name and file path of Niko Table, so the assistant can spot one the model made up. */
function sourceNames() {
  const registry = JSON.parse(readFileSync(join(root, "registry.json"), "utf8"))
  const names = new Set(registry.items.map(i => `@niko-table/${i.name}`))
  for (const file of walk(SOURCE_DIR).filter(f => /\.tsx?$/.test(f))) {
    names.add(relative(SOURCE_DIR, file).replace(/\.tsx?$/, ""))
    const code = readFileSync(file, "utf8")
    for (const m of code.matchAll(
      /^export (?:default )?(?:async )?(?:function|const|class|type|interface) (\w+)/gm,
    ))
      names.add(m[1])
    for (const m of code.matchAll(/^export (?:type )?\{([^}]*)\}/gm))
      for (const n of m[1].split(",")) {
        const name = n.trim().split(/\s+/).at(-1)
        if (name) names.add(name)
      }
  }
  return [...names].sort()
}

/**
 * The short snippet an example page teaches with ("Basic Column Pinning"): its
 * first one after the setup that uses Niko Table and reads the same on every base.
 */
export function keyPart(body) {
  for (const section of body.split(/^(?=## )/m).slice(1)) {
    const heading = section
      .match(/^## (.*)/)[1]
      .replaceAll("`", "")
      .trim()
    if (/^(Introduction|Installation|Prerequisites)/.test(heading)) continue
    for (const [, code] of section.matchAll(/^```tsx?[^\n]*\n([\s\S]*?)^```/gm))
      if (
        code.length >= 100 &&
        code.length <= 1000 &&
        /<Data(Table|Grid)|useDataGrid|useGridColumns/.test(code) &&
        !usesAriaShapedUi(code, root)
      )
        return { part: heading, code: code.trimEnd() }
  }
}

/** The snippet with the imports it uses, taken from the full example, so it works when pasted. */
export function withImports(snippet, full) {
  const used = name =>
    new RegExp(`\\b${name}\\b`).test(snippet) &&
    !new RegExp(`import[^"]*\\b${name}\\b`).test(snippet)
  const imports = [
    ...full.matchAll(
      /^import (type )?\{([^}]*)\} from ("@\/components\/niko-table\/[^"]+")/gm,
    ),
  ].flatMap(([, type = "", names, path]) => {
    const keep = names
      .split(",")
      .map(n => n.trim())
      .filter(n => n && used(n.replace(/^type /, "")))
    return keep.length
      ? [formatImport(`import ${type}{ ${keep.join(", ")} } from ${path}`)]
      : []
  })
  return imports.length ? `${imports.join("\n")}\n\n${snippet}` : snippet
}

export function buildBundle() {
  const skills = readdirSync(SKILLS_DIR)
    .filter(name => !NOT_REACT.includes(name))
    .map(name => join(SKILLS_DIR, name, "SKILL.md"))
    .filter(existsSync)
    .map(file => {
      const { data, body } = parseFrontmatter(readFileSync(file, "utf8"))
      return {
        name: data.name,
        description: data.description,
        body: body.trim(),
      }
    })

  const docs = []
  const demoPages = new Map() // demo id -> { title, url, install }
  for (const file of walk(DOCS_DIR).filter(f => /\.mdx?$/.test(f))) {
    const slug = relative(DOCS_DIR, file)
      .replace(/\.mdx?$/, "")
      .replace(/\/index$/, "")
    if (SKIP_DOCS.some(re => re.test(slug))) continue
    const { data, body } = parseFrontmatter(readFileSync(file, "utf8"))
    const url = `/${slug}`
    const CMD = /command="shadcn@latest add (@niko-table[^"]*)"/g
    const items = text =>
      [...text.matchAll(CMD)].flatMap(c => c[1].split(/\s+/))
    const first = body.match(CMD)?.[0] ?? ""
    const sections = body.split(/^(?=#{2,3} )/m)
    // Only the page's first demo: a later one ("virtualized") is not what the snippet shows.
    let key = keyPart(body)
    for (const m of body.matchAll(/demo="([^"]+)"/g)) {
      // The page's own install line plus any installed in the demo's own section (a page can add items later), so the command always covers the demo's imports.
      const own = sections.find(sec => sec.includes(m[0])) ?? ""
      const all = [
        ...new Set([
          ...items(body).slice(0, items(first).length),
          ...items(own),
        ]),
      ]
      const install = all.length
        ? `shadcn@latest add ${all.join(" ")}`
        : undefined
      if (!demoPages.has(m[1]))
        demoPages.set(m[1], { title: data.title, url, install, key })
      key = undefined
    }
    const chunks = chunkDoc(cleanMdx(body))
    chunks
      .slice(0, slug.startsWith("examples/") ? EXAMPLE_PAGE_CHUNKS : undefined)
      .forEach((c, i) => {
        docs.push({
          id: `${slug}#${i}`,
          url,
          title: data.title,
          heading: c.heading,
          text: c.text,
        })
      })
  }

  const examples = []
  const seen = new Set()
  for (const [demo, page] of demoPages) {
    const base = demo.replace(/^niko-table\//, "").replace(/-state$/, "") // `-state` is the same code, shown with its state
    if (seen.has(base)) continue
    const file = [base, `${base}-state`]
      .map(n => join(EXAMPLES_DIR, `${n}.tsx`))
      .find(existsSync)
    if (!file) continue
    const full = readFileSync(file, "utf8")
    const code = exampleSnippet(full)
    if (!code) continue
    seen.add(base)
    examples.push({
      id: `niko-table/${base}`,
      demo: `niko-table/${basename(file, ".tsx")}`, // the file that exists (`-state` or not): what a live preview renders
      title: page.title,
      url: page.url,
      install: page.install ? `npx ${page.install}` : "",
      part: page.key?.part,
      code: page.key ? withImports(page.key.code, full) : code,
    })
  }

  return { version: 1, skills, docs, examples, names: sourceNames() }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const json = JSON.stringify(buildBundle())
  const bytes = Buffer.byteLength(json)
  if (bytes > MAX_BYTES) {
    console.error(
      `ai-bundle.json is ${bytes} bytes, over the ${MAX_BYTES} budget`,
    )
    process.exit(1)
  }
  const out = join(root, "dist")
  mkdirSync(out, { recursive: true })
  writeFileSync(join(out, "ai-bundle.json"), json)
  const b = JSON.parse(json)
  console.log(
    `ai-bundle.json: ${(bytes / 1024).toFixed(0)} KB, ${b.skills.length} skills, ${b.docs.length} doc chunks, ${b.examples.length} examples`,
  )
}
