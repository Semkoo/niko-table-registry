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
    return { label: "Copy command", text: part.code.replace(/^\s*\$\s*/gm, "") }
  }
  return {
    label: /^(tsx?|typescript)$/.test(part.lang) ? "Copy TSX" : "Copy",
    text: part.code,
  }
}
