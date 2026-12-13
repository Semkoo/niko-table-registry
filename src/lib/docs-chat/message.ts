export type Part =
  { type: "text"; text: string } | { type: "code"; lang: string; code: string }

/**
 * An opening code fence (group 1: its backticks, group 2: its language). It starts
 * a line, or ends one with a language ("like this: ```tsx"); anything else is inline code.
 */
const FENCE =
  "(?:(?<![^\\n])[ \\t]*|(?<=\\s)(?=`{3,}[\\w-]+[ \\t]*\\n))(`{3,})([\\w-]*)[^`\\n]*"
const CODE = new RegExp(`${FENCE}\\n([\\s\\S]*?)(?:\\1|$)`, "g")
// `$`: a fence still being typed.
const CODE_START = new RegExp(`${FENCE}(?:\\n|$)`)

/** Has the model started a code block? */
export const startsCode = (text: string) => new RegExp(`${FENCE}\\n`).test(text)

/** Drop the `<think>…</think>` block Qwen opens every answer with, even when thinking is off. */
export async function* withoutThinking(
  chunks: AsyncIterable<string>,
): AsyncGenerator<string> {
  let head: string | null = ""
  for await (const chunk of chunks) {
    if (head === null) {
      yield chunk
      continue
    }
    head = (head + chunk).trimStart()
    if (
      "<think>".startsWith(head) ||
      (head.startsWith("<think>") && !head.includes("</think>"))
    )
      continue
    const text: string = head.replace(/^<think>[\s\S]*?<\/think>\s*/, "")
    // Still empty: the blank line after the block is on its way.
    head = text ? null : ""
    if (text) yield text
  }
}

/** Split a model answer into prose and fenced code. An unclosed fence (still streaming) counts as code. */
export function splitMessage(content: string): Part[] {
  const parts: Part[] = []
  let last = 0
  for (const m of content.matchAll(CODE)) {
    if (m.index > last)
      parts.push({ type: "text", text: content.slice(last, m.index) })
    parts.push({
      type: "code",
      lang: m[2].toLowerCase(),
      code: m[3].replace(/\n$/, ""),
    })
    last = m.index + m[0].length
  }
  if (last < content.length)
    parts.push({ type: "text", text: content.slice(last) })
  return parts.filter(p => (p.type === "text" ? p.text.trim() : p.code))
}

/** Stands in for the model's words when they are only code, or name something that does not exist. */
export const EXAMPLE_INTRO =
  "Here is a working example. Change its data and columns to match yours."

/** The answer up to its first code block, for when a real example is shown instead. "Do it like this:" would point at nothing, so it goes too. */
export function proseOnly(content: string): string {
  const code = content.search(CODE_START)
  if (code < 0) return content
  // Dropping "1. Import it:" can leave "You need to:" hanging in turn.
  let text = content.slice(0, code).trim()
  for (let prev = ""; prev !== text;) {
    prev = text
    text = text
      .replace(/(^|[.!?]\s+|\n)(?:(?![.!?]\s)[^\n])*:$/, "$1")
      .trim()
      .replace(/(^|\n)\s*(\d+\.|[-*])$/, "")
      .trim()
  }
  return text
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
  example?: {
    demo: string
    title: string
    url: string
    install: string
    /** The docs' own short snippet for it, shown above the live demo. */
    key?: { heading: string; code: string }
  }
  /** The skill that answered: decides which next steps to offer. */
  skill?: string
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
    if (
      m[2].startsWith("@niko-table/") ||
      !known.has(m[2].replace(/^@\/components\/niko-table\//, ""))
    )
      bad.add(m[2])
  }
  for (const [item] of text.matchAll(/@niko-table\/[a-z0-9]+(?:-[a-z0-9]+)*/g))
    if (!known.has(item)) bad.add(item)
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
  | { type: "ul"; items: string[] }
  /** `start`: steps split by a code block keep counting. */
  | { type: "ol"; items: string[]; start: number }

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
        else if (li[1]) blocks.push({ type: "ul", items: [li[3]] })
        else blocks.push({ type: "ol", items: [li[3]], start: Number(li[2]) })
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
    else if (m[2]) add({ type: "bold", text: m[2].replaceAll("`", "") })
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
