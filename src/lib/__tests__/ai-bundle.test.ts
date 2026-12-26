import { describe, expect, it } from "vitest"
import {
  MAX_BYTES,
  buildBundle,
  chunkDoc,
  cleanMdx,
  exampleSnippet,
  formatImport,
} from "../../../scripts/build-ai-bundle.mjs"

describe("formatImport", () => {
  it("keeps short imports on one line and breaks long ones", () => {
    expect(formatImport('import { A } from "@/a"')).toBe(
      'import { A } from "@/a"',
    )
    const long = `import { ${"Name, ".repeat(20)}Last } from "@/components/niko-table/x"`
    const out = formatImport(long)
    expect(out.split("\n").every((l: string) => l.length <= 80)).toBe(true)
    expect(out.startsWith("import {\n  Name,")).toBe(true)
  })
})

describe("ai-bundle", () => {
  it("cleanMdx drops imports and components, keeps install commands and code", () => {
    const out = cleanMdx(
      [
        'import CliCommandCode from "@/x/cli.astro"',
        'import { Aside } from "@astrojs/starlight/components"',
        "",
        '<CliCommandCode action="run" command="shadcn@latest add @niko-table/data-table" />',
        "<Aside>Note</Aside>",
        "```tsx",
        'import { DataTableRoot } from "@/components/niko-table/core/data-table-root"',
        "<Aside>keep me</Aside>",
        "```",
      ].join("\n"),
    )
    expect(out).toContain("npx shadcn@latest add @niko-table/data-table")
    expect(out).toContain("Note")
    expect(out).not.toContain('from "@/x/cli.astro"')
    expect(out).toContain(
      'import { DataTableRoot } from "@/components/niko-table/core/data-table-root"',
    )
    expect(out).toContain("<Aside>keep me</Aside>") // fenced code is untouched
  })

  it("chunkDoc splits on headings and never inside a code fence", () => {
    const fence = "```ts\n" + "const a = 1\n\n".repeat(10) + "```"
    const chunks = chunkDoc(
      `intro\n\n## A\n\ntext\n\n${fence}\n\n## B\n\nmore`,
      60,
    )
    expect(chunks.map(c => c.heading)).toContain("B")
    for (const c of chunks) expect(c.text.split("```").length % 2).toBe(1)
  })

  it("exampleSnippet keeps niko-table imports on one line and the JSX", () => {
    const code = [
      "import {",
      "  A,",
      "  B,",
      '} from "@/components/niko-table/core/a"',
      'import { x } from "lucide-react"',
      "export function T() {",
      "  return (",
      "    <A />",
      "  )",
      "}",
    ].join("\n")
    const out = exampleSnippet(code)
    expect(out).toContain(
      'import { A, B } from "@/components/niko-table/core/a"',
    )
    expect(out).not.toContain("lucide-react")
    expect(out).toContain("<A />")
  })

  it("the real bundle has all skills, doc chunks and examples, under budget", () => {
    const bundle = buildBundle()
    expect(bundle.skills.map((s: { name: string }) => s.name)).toEqual(
      expect.arrayContaining([
        "niko-data-table",
        "niko-table-server-nuqs",
        "niko-data-grid",
      ]),
    )
    // Answers are React.
    expect(JSON.stringify(bundle.skills)).not.toMatch(
      /DataTableRoot\.vue|data-table-root\.svelte/,
    )
    expect(bundle.docs.length).toBeGreaterThan(100)
    expect(bundle.examples.length).toBeGreaterThan(20)
    const faceted = bundle.examples.find(
      (e: { id: string }) => e.id === "niko-table/faceted",
    )
    expect(faceted?.install).toMatch(
      /^npx shadcn@latest add @niko-table\/data-table /,
    )
    const pinning = bundle.examples.find(
      (e: { id: string }) => e.id === "niko-table/column-pinning",
    )
    expect(pinning?.part).toBe("Basic Column Pinning")
    expect(pinning?.code).toContain("columnPinning: {")
    // Only the imports it uses, so it works when pasted.
    expect(pinning?.code).toContain(
      'import { DataTableRoot } from "@/components/niko-table/core/data-table-root"',
    )
    expect(pinning?.code).not.toContain("DataTablePagination")
    expect(Buffer.byteLength(JSON.stringify(bundle), "utf8")).toBeLessThan(
      MAX_BYTES,
    )
    // No MDX import lines or component tags leak into the text.
    for (const d of bundle.docs as { text: string }[]) {
      expect(d.text).not.toMatch(/^import .* from "@\/components\/markdown/m)
      expect(d.text).not.toMatch(/<(CliCommandCode|CodePreview|DocsLink)\b/)
    }
  })
})
