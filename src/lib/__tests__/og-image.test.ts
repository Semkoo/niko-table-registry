import { describe, expect, it } from "vitest"
import { ogImagePath, ogSection, ogTitleSize } from "@/lib/og-image"

describe("og-image", () => {
  it("gives each page its own image and keeps the site image for home", () => {
    expect(ogImagePath("/")).toBe("/og.webp")
    expect(ogImagePath("/404")).toBe("/og.webp")
    expect(ogImagePath("/examples/basic-table")).toBe(
      "/og/examples/basic-table.webp",
    )
    expect(ogImagePath("/blocks/orders-table")).toBe(
      "/og/blocks/orders-table.webp",
    )
  })

  it("names the section", () => {
    expect(ogSection("data-grid/introduction")).toBe("Niko Grid")
    expect(ogSection("blocks/orders-table")).toBe("Blocks")
    expect(ogSection("ask")).toBe("Ask AI")
    expect(ogSection("changelog")).toBe("Niko Table")
  })
  it("shrinks the headline as the title grows", () => {
    expect(ogTitleSize("Installation")).toBe(76)
    expect(ogTitleSize("Infinite Scroll Virtualized Table")).toBe(62)
    expect(
      ogTitleSize("Shadcn-Compatible React Data Table Infinite Scroll"),
    ).toBe(52)
  })
})
