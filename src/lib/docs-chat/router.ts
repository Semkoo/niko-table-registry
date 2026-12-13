/**
 * Client-side router for the docs assistant. Pure TypeScript (no DOM, no
 * model): it picks what a small browser model should read for one question.
 *
 *   A. skill   - match the question to a skill's description, keep its best sections
 *   B. docs    - MiniSearch over the heading chunks of dist/ai-bundle.json, top 3
 *   C. prompt  - skill rules + doc chunks + one example + the question
 *
 * A 1.5B model with a 4k-token window fails when it is overloaded, so every
 * part has a character budget (about 3 characters per token for code).
 */

import MiniSearch from "minisearch"

export interface BundleSkill {
  name: string
  description: string
  body: string
}
export interface BundleDoc {
  id: string
  url: string
  title: string
  heading: string
  text: string
}
export interface BundleExample {
  id: string
  demo: string
  title: string
  url: string
  code: string
}
export interface AiBundle {
  version: number
  skills: BundleSkill[]
  docs: BundleDoc[]
  examples: BundleExample[]
}

export const BUDGET = {
  skillChars: 2000,
  docChunks: 3,
  docChunkChars: 1400,
  exampleChars: 1200,
} as const

const DEFAULT_SKILL = "niko-table-setup"
const ROUTER_SKILL = "niko-table-best-practices" // only points to the others

export const SYSTEM_RULES = [
  "You are the Niko Table docs assistant. Niko Table is a shadcn-compatible React data table and editable data grid built on TanStack Table.",
  "Answer ONLY from the RULES, DOCS and EXAMPLE below. If they do not cover the question, say you are not sure and point to https://niko-table.com.",
  "Import with direct file paths exactly as shown, for example `@/components/niko-table/core/data-table-root`. Never import from a barrel or invent a path, prop or component.",
  "Install with `npx shadcn@latest add @niko-table/<item>`, using only item names that appear in the DOCS.",
  "Keep answers short. Give one TypeScript snippet when code helps.",
].join("\n")

/** Cut `text` at a line boundary under `max`; close a code fence cut open. */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text
  const cut = text.slice(0, Math.max(text.lastIndexOf("\n", max), 0) || max)
  return (cut.split("```").length % 2 === 0 ? `${cut}\n\`\`\`` : cut) + "\n..."
}

export function splitSections(body: string): { id: string; text: string }[] {
  return body
    .split(/^(?=## )/m)
    .map((text, i) => ({ id: String(i), text: text.trim() }))
    .filter(s => s.text)
}

const SEARCH = { prefix: true, fuzzy: 0.2, combineWith: "OR" } as const

export function createRouter(bundle: AiBundle) {
  const skills = bundle.skills.filter(s => s.name !== ROUTER_SKILL)
  const skillIndex = new MiniSearch<BundleSkill>({
    idField: "name",
    fields: ["name", "description"],
    storeFields: ["name"],
    searchOptions: { ...SEARCH, boost: { description: 2 } },
  })
  skillIndex.addAll(skills)

  const docIndex = new MiniSearch<BundleDoc>({
    fields: ["heading", "title", "text"],
    storeFields: ["id"],
    searchOptions: { ...SEARCH, boost: { heading: 3, title: 2 } },
  })
  docIndex.addAll(bundle.docs)
  const docById = new Map(bundle.docs.map(d => [d.id, d]))

  const exampleIndex = new MiniSearch<BundleExample>({
    fields: ["title", "id"],
    storeFields: ["id"],
    searchOptions: { ...SEARCH, boost: { title: 2 } },
  })
  exampleIndex.addAll(bundle.examples)
  const exampleById = new Map(bundle.examples.map(e => [e.id, e]))

  /** Step A: the skill whose description fits the question best. */
  function pickSkill(question: string): BundleSkill | undefined {
    const hit = skillIndex.search(question)[0]
    return skills.find(s => s.name === (hit?.id ?? DEFAULT_SKILL))
  }

  /** The skill's best sections for this question, within the character budget. */
  function skillRules(skill: BundleSkill, question: string): string {
    const sections = splitSections(skill.body)
    const index = new MiniSearch({ fields: ["text"], searchOptions: SEARCH })
    index.addAll(sections)
    const ranked = index.search(question).map(r => sections[Number(r.id)])
    // The first section is the skill's own summary; always read it first.
    const picked = [sections[0], ...ranked.filter(s => s !== sections[0])]
    let out = ""
    for (const s of picked) {
      const room = BUDGET.skillChars - out.length
      if (room < 200) break
      out += `${out ? "\n\n" : ""}${clip(s.text, room)}`
    }
    return out
  }

  /** Steps A, B, C: everything the model reads for one question. */
  function route(question: string) {
    const skill = pickSkill(question)
    const docs = docIndex
      .search(question)
      .slice(0, BUDGET.docChunks)
      .map(r => docById.get(String(r.id)))
      .filter((d): d is BundleDoc => !!d)
    const example = exampleById.get(
      String(exampleIndex.search(question)[0]?.id),
    )

    const rules = skill ? skillRules(skill, question) : ""
    const docText = docs
      .map(
        d =>
          `### ${d.title}: ${d.heading} (${d.url})\n${clip(d.text, BUDGET.docChunkChars)}`,
      )
      .join("\n\n")
    const exampleText = example
      ? `### ${example.title} (${example.url})\n\`\`\`tsx\n${clip(example.code, BUDGET.exampleChars)}\n\`\`\``
      : ""

    const system = `${SYSTEM_RULES}\n\nRULES (${skill?.name ?? "none"}):\n${rules}`
    const user = [
      `DOCS:\n${docText || "(nothing found)"}`,
      exampleText && `EXAMPLE:\n${exampleText}`,
      `QUESTION: ${question}`,
    ]
      .filter(Boolean)
      .join("\n\n")
    return { skill: skill?.name, docs, example, system, user }
  }

  /** Plain docs search, for browsers that cannot run the model. */
  function search(query: string, limit = 8) {
    return docIndex
      .search(query)
      .slice(0, limit)
      .map(r => docById.get(String(r.id)))
      .filter((d): d is BundleDoc => !!d)
  }

  return { pickSkill, route, search }
}

/** Static hosting: the bundle is a plain file next to the site. */
export async function loadBundle(url = "/ai-bundle.json"): Promise<AiBundle> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Could not load ${url} (${res.status})`)
  return res.json()
}
