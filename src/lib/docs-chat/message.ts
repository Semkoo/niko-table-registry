export type Part =
  { type: "text"; text: string } | { type: "code"; lang: string; code: string }

/** Split a model answer into prose and fenced code. An unclosed fence (still streaming) counts as code. */
export function splitMessage(content: string): Part[] {
  const parts: Part[] = []
  const re = /```([\w-]*)[^\n]*\n([\s\S]*?)(?:```|$)/g
  let last = 0
  for (const m of content.matchAll(re)) {
    if (m.index > last)
      parts.push({ type: "text", text: content.slice(last, m.index) })
    parts.push({
      type: "code",
      lang: m[1].toLowerCase(),
      code: m[2].replace(/\n$/, ""),
    })
    last = m.index + m[0].length
  }
  if (last < content.length)
    parts.push({ type: "text", text: content.slice(last) })
  return parts.filter(p => (p.type === "text" ? p.text.trim() : p.code))
}

const SHELL = new Set(["bash", "sh", "shell", "zsh", "console", "terminal"])

/** What the Copy button on a code block copies and how it is labelled. */
export function copyTarget(part: { lang: string; code: string }) {
  if (
    SHELL.has(part.lang) ||
    /^\s*(npx|pnpm dlx|bunx|yarn dlx)\s+shadcn/.test(part.code)
  ) {
    return {
      label: "Copy command",
      text: part.code.replace(/^\s*\$[ \t]+/gm, ""),
    }
  }
  return {
    label: /^(tsx?|typescript)$/.test(part.lang) ? "Copy TSX" : "Copy",
    text: part.code,
  }
}

export interface Source {
  title: string
  heading: string
  url: string
}
export interface ChatMessage {
  role: "user" | "assistant"
  content: string
  /** The full prompt the model got (rules + docs + question): paste it into any other AI. */
  prompt?: string
  /** The doc pages the answer was built from; known before the first token. */
  sources?: Source[]
  /** The docs example that best fits the question: shown as a live preview plus its code. */
  example?: { demo: string; title: string; url: string; install: string }
  /** The question this answers: goes into a prefilled GitHub issue. */
  question?: string
  /** A bug or idea question: shows the issue buttons. */
  feedback?: boolean
  /** Names in the answer that are not in the docs or the source: the model made them up. */
  invented?: string[]
}

const OURS =
  /^(DataTable|DataGrid|Grid|Niko|useDataTable|useDataGrid|useGrid)\w+$/

/** Niko Table names and import paths in an answer that do not exist. */
export function inventedNames(text: string, known: Set<string>): string[] {
  const bad = new Set<string>()
  for (const m of text.matchAll(
    /import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+["']([^"']*niko-table[^"']*)["']/g,
  )) {
    for (const part of m[1].split(",")) {
      const name = part
        .trim()
        .replace(/^type\s+/, "")
        .split(/\s+/)[0]
      if (name && !known.has(name)) bad.add(name)
    }
    // `@niko-table/x` is an install name, never an import path.
    if (!known.has(m[2].replace(/^@\/components\/niko-table\//, "")))
      bad.add(m[2])
  }
  const declared = new Set(
    [...text.matchAll(/\b(?:const|function|type|interface)\s+(\w+)/g)].map(
      m => m[1],
    ),
  )
  for (const m of text.matchAll(/`<?\/?(\w+)[^`\n]*`|<([A-Z]\w+)/g)) {
    const name = m[1] ?? m[2]
    if (OURS.test(name) && !known.has(name) && !declared.has(name))
      bad.add(name)
  }
  return [...bad]
}

export type Block =
  | { type: "p"; text: string }
  | { type: "h"; text: string }
  | { type: "ul" | "ol"; items: string[] }

/** Prose (no code fences) to blocks: headings, lists, paragraphs. Safe on half-written text. */
export function parseBlocks(text: string): Block[] {
  const blocks: Block[] = []
  for (const chunk of text.split(/\n{2,}/)) {
    const lines = chunk.split("\n").filter(l => l.trim())
    let para: string[] = []
    const flush = () => {
      if (para.length) blocks.push({ type: "p", text: para.join("\n") })
      para = []
    }
    for (const line of lines) {
      const h = line.match(/^#{1,4}\s+(.*)$/)
      const li = line.match(/^\s*(?:([-*•])|(\d+)[.)])\s+(.+)$/)
      if (h) {
        flush()
        blocks.push({ type: "h", text: h[1] })
      } else if (li) {
        flush()
        const type = li[1] ? "ul" : "ol"
        const last = blocks.at(-1)
        if (last && last.type === type) last.items.push(li[3])
        else blocks.push({ type, items: [li[3]] })
      } else if (
        /^\s{2,}\S/.test(line) &&
        blocks.at(-1)?.type !== "p" &&
        !para.length
      ) {
        // a wrapped line of the previous list item
        const last = blocks.at(-1)
        if (last && (last.type === "ul" || last.type === "ol"))
          last.items[last.items.length - 1] += ` ${line.trim()}`
        else para.push(line)
      } else para.push(line)
    }
    flush()
  }
  return blocks
}

export type Inline =
  | { type: "text" | "code" | "bold"; text: string }
  | { type: "link"; text: string; href: string }

const SAFE_HREF = /^(https?:\/\/|\/|#)/

/** `code`, **bold** and [links](url). An unclosed marker (still streaming) stays plain text. */
export function parseInline(text: string): Inline[] {
  const out: Inline[] = []
  const add = (n: Inline) => {
    const prev = out.at(-1)
    if (n.type === "text" && prev?.type === "text") prev.text += n.text
    else out.push(n)
  }
  let last = 0
  for (const m of text.matchAll(
    /`([^`\n]+)`|\*\*([^*\n]+)\*\*|\[([^\]\n]+)\]\(([^)\s]+)\)/g,
  )) {
    if (m.index > last) add({ type: "text", text: text.slice(last, m.index) })
    if (m[1]) add({ type: "code", text: m[1] })
    else if (m[2]) add({ type: "bold", text: m[2] })
    else if (SAFE_HREF.test(m[4])) add({ type: "link", text: m[3], href: m[4] })
    else add({ type: "text", text: m[0] })
    last = m.index + m[0].length
  }
  if (last < text.length) add({ type: "text", text: text.slice(last) })
  return out
}

/** True when the last 12 lines are only 3 or fewer distinct lines: a small model stuck in a loop. */
export function isLooping(text: string): boolean {
  const lines = text
    .split("\n")
    .map(l => l.trim())
    .filter(Boolean)
    .slice(-12)
  return lines.length === 12 && new Set(lines).size <= 3
}

/** Drop the repeated tail, keeping each looping line once and everything before the loop. */
export function trimLoop(text: string): string {
  const lines = text.split("\n")
  const loop = new Set(
    lines
      .map(l => l.trim())
      .filter(Boolean)
      .slice(-12),
  )
  // Walk back over the lines that only repeat the tail's few distinct lines.
  let start = lines.length
  while (
    start > 0 &&
    (!lines[start - 1].trim() || loop.has(lines[start - 1].trim()))
  )
    start--
  const seen = new Set<string>()
  const once = lines.slice(start).filter(l => {
    const t = l.trim()
    if (!t || seen.has(t)) return false
    seen.add(t)
    return true
  })
  return [...lines.slice(0, start), ...once].join("\n").trimEnd()
}
