import { describe, expect, it } from "vitest"
import { parseDocsLog } from "../docs-dates"

describe("parseDocsLog", () => {
  it("takes the newest commit as modified and the oldest as published", () => {
    const log = [
      "2026-12-03T10:00:00-05:00",
      "",
      "src/content/docs/examples/basic-table.mdx",
      "2026-11-01T10:00:00-05:00",
      "",
      "src/content/docs/examples/basic-table.mdx",
      "src/content/docs/examples/index.mdx",
      "src/content/docs/index.mdx",
    ].join("\n")
    const dates = parseDocsLog(log)
    expect(dates.get("/examples/basic-table")).toEqual({
      published: "2026-11-01T10:00:00-05:00",
      modified: "2026-12-03T10:00:00-05:00",
    })
    expect(dates.get("/examples")?.published).toBe("2026-11-01T10:00:00-05:00")
    expect(dates.get("/")?.modified).toBe("2026-11-01T10:00:00-05:00")
  })
})
