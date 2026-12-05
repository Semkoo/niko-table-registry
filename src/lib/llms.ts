/**
 * Builds /llms.txt (an index of every page) and /llms-full.txt (every docs
 * page as plain markdown) from the sidebar, so neither drifts from the site.
 */

export type LlmsPage = { path: string; title: string; description?: string }

export type SidebarEntry =
  | { label: string; slug: string }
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
 * "###". Every listed path is added to `listed`.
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
    } else {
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
