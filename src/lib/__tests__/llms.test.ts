import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import {
  llmsFullText,
  mdxToMarkdown,
  sidebarSections,
  slugPath,
} from "@/lib/llms"
import {
  lastmodFromLog,
  pageForFile,
} from "../../../scripts/sitemap-lastmod.mjs"

it("maps the /ask page and its sources to /ask for lastmod", () => {
  expect(pageForFile("src/pages/ask.astro")).toBe("/ask")
  expect(pageForFile("src/lib/docs-chat/router.ts")).toBe("/ask")
  expect(pageForFile("src/components/docs-chat/docs-chat.tsx")).toBe("/ask")
})

it("maps a Vue or Svelte block's files to its page for lastmod", () => {
  expect(pageForFile("src/pages/vue/blocks.astro")).toBe("/vue/blocks")
  expect(pageForFile("src/registry/vue/blocks/a-table/ATable.vue")).toBe(
    "/vue/blocks/a-table",
  )
  expect(pageForFile("src/pages/svelte/blocks.astro")).toBe("/svelte/blocks")
  expect(pageForFile("src/registry/svelte/blocks/a-table/a-table.svelte")).toBe(
    "/svelte/blocks/a-table",
  )
})

describe("mdxToMarkdown", () => {
  it("drops imports, exports and tags but keeps their text", () => {
    const body = [
      'import X from "@/x"',
      "export const ITEMS = [1]",
      "",
      '<DocsLink href="/a">Source</DocsLink>',
      "<CodePreview",
      '  demo="a"',
      "  title={`b`}",
      "/>",
      "Use `<DataGrid>` here.",
    ].join("\n")
    expect(mdxToMarkdown(body)).toBe("Source\n\nUse `<DataGrid>` here.")
  })

  it("keeps code blocks as written, even indented ones", () => {
    const body =
      "1. Step\n\n   ```tsx\n   <DataTable />\n   export x\n   ```\n\n<Steps>"
    expect(mdxToMarkdown(body)).toBe(
      "1. Step\n\n   ```tsx\n   <DataTable />\n   export x\n   ```",
    )
  })
})

describe("sidebarSections", () => {
  it("lists every slug under its group heading", () => {
    const pages = new Map(
      ["/a", "/b/c"].map(path => [
        path,
        { path, title: path, description: "d" },
      ]),
    )
    const listed = new Set<string>()
    const out = sidebarSections(
      [
        {
          label: "G",
          items: [
            { label: "A", slug: "a" },
            { label: "S", items: [{ label: "C", slug: "b/c" }] },
          ],
        },
      ],
      pages,
      "https://x.com",
      listed,
    )
    expect(out).toEqual([
      "## G",
      "- [/a](https://x.com/a): d",
      "### S",
      "- [/b/c](https://x.com/b/c): d",
    ])
    expect([...listed]).toEqual(["/a", "/b/c"])
    expect(slugPath("index")).toBe("/")
  })
})

describe("sitemap lastmod", () => {
  it("maps source files to pages", () => {
    expect(pageForFile("src/content/docs/index.mdx")).toBe("/")
    expect(pageForFile("src/content/docs/contributing/index.mdx")).toBe(
      "/contributing",
    )
    expect(pageForFile("src/content/docs/examples/basic-table.mdx")).toBe(
      "/examples/basic-table",
    )
    expect(pageForFile("src/data/blocks.ts")).toBe("/blocks")
    expect(
      pageForFile("src/registry/bases/base/blocks/orders-table/x.tsx"),
    ).toBe("/blocks/orders-table")
    expect(pageForFile("src/lib/x.ts")).toBeNull()
  })

  it("skips mass edits unless a page has nothing else", () => {
    const sweep = Array.from(
      { length: 25 },
      (_, i) => `src/content/docs/p${i}.mdx`,
    )
    const log = [
      "@2026-03-01",
      ...sweep,
      "",
      "@2026-02-01",
      "src/content/docs/p1.mdx",
      "",
      "@2026-01-01",
      "src/content/docs/p1.mdx",
      "src/content/docs/p2.mdx",
    ].join("\n")
    const dates = lastmodFromLog(log)
    expect(dates.get("/p1")).toBe("2026-02-01")
    expect(dates.get("/p2")).toBe("2026-01-01")
    expect(dates.get("/p3")).toBe("2026-03-01")
  })
})

describe("mdxToMarkdown install commands", () => {
  it("keeps the command a component renders", () => {
    expect(
      mdxToMarkdown(
        '<CliCommandCode action="run" command="shadcn@latest add @niko-table/data-table-grid" />\n\n<Installation registryItem="data-table" />',
      ),
    ).toBe(
      "`npx shadcn@latest add @niko-table/data-table-grid`\n\n`npx shadcn@latest add @niko-table/data-table`",
    )
  })
})

describe("llmsFullText", () => {
  it("shows no adapter import inside a code block", async () => {
    const dir = join(process.cwd(), "src/content/docs")
    const docs = readdirSync(dir, { recursive: true, encoding: "utf8" })
      .filter(file => file.endsWith(".mdx"))
      .map(file => ({
        id: file.replace(/\.mdx$/, ""),
        data: { title: file },
        body: readFileSync(join(dir, file), "utf8"),
      }))
    const text = await llmsFullText(docs, "https://niko-table.com")
    expect(text).toContain(
      "start with https://niko-table.com/svelte are for Svelte",
    )

    let fence = ""
    let blocks = 0
    const offenders: string[] = []
    for (const line of text.split("\n")) {
      const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1]
      if (!fence && mark) {
        fence = mark
        blocks++
      } else if (fence && line.trim() === fence) fence = ""
      else if (fence && line.includes("niko-table/adapters/"))
        offenders.push(line)
    }
    expect(blocks).toBeGreaterThan(100)
    expect(offenders).toEqual([])
  }, 60_000)
})
