import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { issueUrl } from "../feedback"

const repo = "https://github.com/Semkoo/niko-table-registry"
const templates = join(
  import.meta.dirname,
  "../../../../.github/ISSUE_TEMPLATE",
)

describe("issueUrl", () => {
  it.each(["bug", "feature"] as const)(
    "%s fills a field the form has",
    kind => {
      const url = new URL(
        issueUrl(repo, kind, { question: "a & b #1?", details: "It broke" }),
      )
      const template = url.searchParams.get("template")!
      const form = readFileSync(join(templates, template), "utf8")
      const field = [...url.searchParams.keys()].find(k => k !== "template")!
      expect(form).toContain(`id: ${field}`)
      expect(url.searchParams.get(field)).toContain("It broke")
      expect(url.searchParams.get(field)).toContain("a & b #1?")
    },
  )

  it.each(["word ", "表格 "])("stays short enough for GitHub: %s", unit => {
    const long = unit.repeat(2000)
    const url = issueUrl(repo, "bug", {
      question: long,
      answer: long,
      details: long,
    })
    expect(url.length).toBeLessThan(8000)
  })
})
