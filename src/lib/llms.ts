/**
 * Builds /llms.txt (an index of every page) and /llms-full.txt (every docs
 * page as plain markdown) from the sidebar, so neither drifts from the site.
 */
import { codeByBase } from "../../scripts/code-by-base.mjs"

export type LlmsPage = { path: string; title: string; description?: string }

export type SidebarEntry =
  | { label: string; slug: string }
  | { label: string; link: string }
  | { label: string; items: readonly SidebarEntry[] }

/** "examples/basic-table" -> "/examples/basic-table"; "index" -> "/". */
export function slugPath(slug: string) {
  return slug === "index" ? "/" : `/${slug}`
}

function line(origin: string, page: LlmsPage) {
  const url = page.path === "/" ? `${origin}/` : `${origin}${page.path}`
  return `- [${page.title}](${url})${page.description ? `: ${page.description}` : ""}`
}

/**
 * Markdown sections for the sidebar: a top-level group is "##", a nested one
 * "###". Every listed path is added to `listed`. A `link` is to a page with no
 * docs file (the blocks), which /llms.txt lists by itself.
 */
export function sidebarSections(
  sidebar: readonly SidebarEntry[],
  pages: ReadonlyMap<string, LlmsPage>,
  origin: string,
  listed: Set<string>,
  depth = 2,
): string[] {
  const out: string[] = []
  const links: string[] = []
  for (const entry of sidebar) {
    if ("slug" in entry) {
      const page = pages.get(slugPath(entry.slug))
      if (!page) throw new Error(`llms.txt: no page for slug ${entry.slug}`)
      links.push(line(origin, page))
      listed.add(page.path)
    } else if ("items" in entry) {
      if (links.length) out.push(links.splice(0).join("\n"))
      out.push(`${"#".repeat(depth)} ${entry.label}`)
      out.push(
        ...sidebarSections(entry.items, pages, origin, listed, depth + 1),
      )
    }
  }
  if (links.length) out.push(links.join("\n"))
  return out
}

export function pageLines(origin: string, pages: readonly LlmsPage[]) {
  return pages.map(page => line(origin, page)).join("\n")
}

const FENCE = /^\s*(```|~~~)/
// A JSX or HTML tag, attributes may span lines and hold "...", '...' or {...}.
const TAG =
  /<\/?[A-Za-z][\w.-]*(?:\s(?:[^<>"'{}]|"[^"]*"|'[^']*'|\{(?:[^{}]|\{[^{}]*\})*\})*)?\/?>/g
const INLINE_CODE = /`[^`\n]+`/g
// Install commands that components render, kept as shell lines.
const CLI_COMMAND =
  /<CliCommandCode\s+action="(run|install)"\s+command="([^"]+)"\s*\/>/g
const INSTALLATION = /<Installation\s+registryItem="([^"]+)"\s*\/>/g
const LIST_ITEM = /^\s*([-*+]|\d+\.)\s/

function stripProse(text: string) {
  const codes: string[] = []
  return (
    text
      .replace(
        CLI_COMMAND,
        (_, action: string, command: string) =>
          `\`${action === "run" ? "npx" : "npm install"} ${command}\``,
      )
      .replace(
        INSTALLATION,
        (_, item: string) => `\`npx shadcn@latest add @niko-table/${item}\``,
      )
      .replace(INLINE_CODE, code => `\uE000${codes.push(code) - 1}\uE000`)
      .replace(TAG, "")
      .replace(/\uE000(\d+)\uE000/g, (_, i: string) => codes[Number(i)])
      .split("\n")
      .filter(l => !/^\s*(import|export)\s/.test(l))
      // Text from inside a tag keeps the tag's indent; drop it so it does not
      // read as a code block. List items keep their nesting.
      .map(l => (LIST_ITEM.test(l) ? l : l.trim()))
      .join("\n")
  )
}

/**
 * An MDX body as plain markdown: imports, exports and JSX/HTML tags go (the
 * text inside a tag stays), code blocks stay as written.
 */
export function mdxToMarkdown(body: string) {
  const out: string[] = []
  let prose: string[] = []
  let fence = false
  for (const l of body.split("\n")) {
    if (!fence && FENCE.test(l)) {
      out.push(stripProse(prose.join("\n")))
      prose = []
      fence = true
      out.push(l)
    } else if (fence) {
      out.push(l)
      if (/^(`{3,}|~{3,})$/.test(l.trim())) fence = false
    } else prose.push(l)
  }
  out.push(stripProse(prose.join("\n")))
  return out
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

// A tsx/jsx fence, indented (in a list) or not.
const REACT_FENCE =
  /^([ \t]*)(`{3,}|~{3,})((?:tsx|jsx)\b[^\n]*)\n([\s\S]*?)\n\1\2[ \t]*$/gm

/** Markdown with each tsx/jsx block as Base UI installs it. */
async function baseUiCode(markdown: string) {
  const blocks = await Promise.all(
    [...markdown.matchAll(REACT_FENCE)].map(
      async ([block, indent, fence, info, code]) => {
        const source = code.replaceAll(`\n${indent}`, "\n").slice(indent.length)
        const groups = await codeByBase(source, `snippet.${info.slice(0, 3)}`)
        const base =
          groups.find(group => group.bases.includes("base"))?.code ?? source
        if (base === source) return [block, block]
        const body = base.trimEnd().replace(/^(?=.)/gm, indent)
        return [block, `${indent}${fence}${info}\n${body}\n${indent}${fence}`]
      },
    ),
  )
  const rewritten = new Map(blocks.map(([from, to]) => [from, to]))
  return markdown.replace(REACT_FENCE, block => rewritten.get(block) ?? block)
}

/** llms-full.txt: every docs page as markdown, code as Base UI installs it. */
export async function llmsFullText(
  docs: readonly {
    id: string
    data: { title: string; description?: string }
    body?: string
  }[],
  origin: string,
) {
  const pages = await Promise.all(
    [...docs]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map(async ({ id, data, body = "" }) => {
        const path = slugPath(id)
        const url = path === "/" ? `${origin}/` : `${origin}${path}`
        const markdown = await baseUiCode(mdxToMarkdown(body))
        return `# ${data.title}\n\nURL: ${url}\n\n${data.description ? `> ${data.description}\n\n` : ""}${markdown.replaceAll("](/", `](${origin}/`)}`
      }),
  )
  return `# Niko Table: full documentation

Every docs page as markdown. Index: ${origin}/llms.txt

Imports: import shadcn components from \`@/components/ui/\`, on every base. No install has an \`adapters/\` folder.

The code below is the Base UI version. On Radix UI, React Aria or UI SDK, use the docs pages linked under each title and pick your base there: each example's Code tab shows your base's code. On React Aria, and on UI SDK where its code differs, short snippets inside a page are Base UI only.

Pages whose URL starts with ${origin}/vue are for Vue and shadcn-vue. Pages that start with ${origin}/svelte are for Svelte and shadcn-svelte. All others are for React.

---

${pages.join("\n\n---\n\n")}
`
}
