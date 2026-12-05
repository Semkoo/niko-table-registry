import { describe, expect, it } from "vitest"
import { pagePath } from "@/lib/page-path"

describe("pagePath", () => {
  it("drops the .html of a built page and any trailing slash", () => {
    expect(pagePath("/examples/basic-table.html")).toBe("/examples/basic-table")
    expect(pagePath("/examples/basic-table/")).toBe("/examples/basic-table")
    expect(pagePath("/examples/basic-table")).toBe("/examples/basic-table")
    expect(pagePath("/blocks/index.html")).toBe("/blocks")
  })

  it("keeps the home page at /", () => {
    expect(pagePath("/index.html")).toBe("/")
    expect(pagePath("/")).toBe("/")
    expect(pagePath("")).toBe("/")
  })
})
