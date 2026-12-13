import { describe, expect, it } from "vitest"
import { buildBundle } from "../../../../scripts/build-ai-bundle.mjs"
import {
  BUDGET,
  SYSTEM_RULES,
  clip,
  createRouter,
  type AiBundle,
} from "../router"

const router = createRouter(buildBundle() as AiBundle)

describe("router: step A, skill selection", () => {
  it.each([
    [
      "How do I make an editable spreadsheet grid with cell editors?",
      "niko-grid-editor",
    ],
    ["edit a cell and validate it in the grid", "niko-grid-editor"],
    ["Set up server-side pagination with nuqs", "niko-table-server-nuqs"],
    [
      "sync filters to the URL so I can share the link",
      "niko-table-server-nuqs",
    ],
    ["Build a faceted filter table", "niko-table-setup"],
    ["row drag and drop", "niko-table-setup"],
    ["how do I install it with radix", "niko-table-setup"],
    ["hello", "niko-table-setup"], // nothing matches: the default
  ])("%s -> %s", (q, skill) => {
    expect(router.pickSkill(q)?.name).toBe(skill)
  })
})

describe("router: steps B and C, retrieval and prompt", () => {
  it("finds the faceted filter docs", () => {
    const { docs } = router.route("faceted filter")
    expect(docs).toHaveLength(BUDGET.docChunks)
    expect(docs.map(d => d.text).join(" ")).toMatch(/Faceted/i)
  })

  it("pairs a question with an example that has real imports", () => {
    const { example } = router.route("server-side pagination with nuqs")
    expect(example?.code).toContain("@/components/niko-table/")
  })

  it("builds a prompt with the strict rules and the question last", () => {
    const { system, user } = router.route("Create an editable Niko Grid")
    expect(system).toContain(SYSTEM_RULES)
    expect(system).toContain("RULES (niko-grid-editor)")
    expect(user.endsWith("QUESTION: Create an editable Niko Grid")).toBe(true)
  })

  it("stays inside the context budget for every starter question", () => {
    const questions = [
      "Build a faceted filter table",
      "Set up server-side pagination with Nuqs",
      "Create an editable Niko Grid",
      "virtualized table with 100000 rows",
      "row selection with a bulk action bar",
      "group rows by a column",
      "persist column sizes",
      "tree table with expandable rows",
    ]
    const max =
      SYSTEM_RULES.length +
      BUDGET.skillChars +
      BUDGET.docChunks * (BUDGET.docChunkChars + 120) +
      BUDGET.exampleChars +
      800
    for (const q of questions) {
      const { system, user } = router.route(q)
      expect(system.length + user.length, q).toBeLessThan(max)
    }
  })
})

describe("clip", () => {
  it("cuts at a line and closes a code fence it cut open", () => {
    const out = clip(
      "intro\n```ts\nconst a = 1\nconst b = 2\nconst c = 3\n```",
      30,
    )
    expect(out.split("```").length % 2).toBe(1)
    expect(out.length).toBeLessThan(60)
  })
  it("leaves short text alone", () => {
    expect(clip("short", 100)).toBe("short")
  })
})
