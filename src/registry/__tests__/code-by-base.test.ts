/**
 * The docs show each base's real code (scripts/code-by-base.mjs): a base's
 * own copy of the file where it has one, else the source run through
 * scripts/rewrite-for-base.mjs. React Aria has no rewrite: without its own
 * copy, code that imports a shadcn component has no React Aria version. UI
 * SDK's shadcn API is Base UI-shaped: code in a shape it writes differently
 * has no UI SDK version.
 */
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { codeByBase } from "../../../scripts/code-by-base.mjs"
import {
  NO_ARIA_SNIPPET,
  NO_ARIA_SNIPPET_NO_EXAMPLE,
  noSnippetNote,
  remarkBaseCode,
} from "../../../scripts/remark-base-code.mjs"

const REPO = join(__dirname, "../../..")

const SOURCE = `import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export function Demo() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button />}>Open</DropdownMenuTrigger>
      <DropdownMenuContent>Hi</DropdownMenuContent>
    </DropdownMenu>
  )
}
`

type Group = { bases: string[]; code: string }
const groupOf = (groups: Group[], base: string) =>
  groups.find(group => group.bases.includes(base))!

describe("codeByBase", () => {
  it("gives each base its own code, equal code grouped", async () => {
    const groups: Group[] = await codeByBase(SOURCE, "demo.tsx", REPO)

    expect(groups.flatMap(group => group.bases).sort()).toEqual([
      "base",
      "radix",
      "ui-sdk",
    ])
    const codes = groups.map(group => group.code)
    expect(new Set(codes).size).toBe(codes.length)

    const base = groupOf(groups, "base").code
    expect(base).toContain("render=")
    expect(base).toContain("@/components/ui/dropdown-menu")
    expect(base).not.toContain("niko-table/adapters")

    const radix = groupOf(groups, "radix").code
    expect(radix).toContain("asChild")
    expect(radix).not.toContain("niko-table/adapters")

    // UI SDK's dropdown menu is Base UI-shaped: the same code.
    expect(groupOf(groups, "ui-sdk")).toBe(groupOf(groups, "base"))
  })

  it("folds a UI SDK checkbox's indeterminate into checked", async () => {
    const code = `import { Checkbox } from "@/components/ui/checkbox"\n\nexport const c = <Checkbox checked={all} indeterminate={some} />\n`
    const groups: Group[] = await codeByBase(code, "demo.tsx", REPO)
    expect(groupOf(groups, "ui-sdk").code).toContain(
      `checked={some ? "indeterminate" : all}`,
    )
  })

  it("gives UI SDK no group for a shape it writes differently", async () => {
    for (const code of [
      `import { TooltipProvider } from "@/components/ui/tooltip"\n\nexport const t = <TooltipProvider />\n`,
      `<Calendar onSelect={f} />\n`,
    ]) {
      const groups: Group[] = await codeByBase(code, "demo.tsx", REPO)
      expect(groups.flatMap(group => group.bases)).not.toContain("ui-sdk")
    }
  })

  it("gives React Aria only its own copy", async () => {
    const own = `const aria = 1\n`
    const groups: Group[] = await codeByBase(SOURCE, "demo.tsx", REPO, {
      aria: own,
    })
    expect(groupOf(groups, "aria")).toEqual({ bases: ["aria"], code: own })
  })

  it("keeps code every base installs alike in one group", async () => {
    const badge = `import { Badge } from "@/components/ui/badge"\n`
    expect(await codeByBase(badge, "demo.tsx", REPO)).toEqual([
      { bases: ["base", "radix", "ui-sdk"], code: badge },
    ])
    const plain = `const x = 1\n`
    expect(await codeByBase(plain, "demo.tsx", REPO)).toEqual([
      { bases: ["base", "radix", "aria", "ui-sdk"], code: plain },
    ])
  })

  it("shows a base's own copy where it has one", async () => {
    for (const code of [SOURCE, `const x = 1\n`]) {
      const own = `const radix = 1\n`
      const groups: Group[] = await codeByBase(code, "demo.tsx", REPO, {
        radix: own,
      })
      expect(groupOf(groups, "radix")).toEqual({ bases: ["radix"], code: own })
    }
  })

  it("throws on a snippet it cannot rewrite", async () => {
    await expect(
      codeByBase(
        `import Button from "@/components/ui/button"\n`,
        "demo.tsx",
        REPO,
      ),
    ).rejects.toThrow(/demo\.tsx:1/)
  })
})

describe("remarkBaseCode", () => {
  it("swaps a tsx block that imports shadcn for one block per group", async () => {
    const tree = {
      type: "root",
      children: [
        { type: "code", lang: "tsx", meta: "showLineNumbers", value: SOURCE },
        { type: "code", lang: "bash", value: "npx shadcn add" },
      ],
    }
    await remarkBaseCode({ root: REPO })(tree)

    const [wrappers, bash] = [tree.children.slice(0, -1), tree.children.at(-1)]
    expect(bash).toMatchObject({ type: "code", lang: "bash" })
    const groups = await codeByBase(SOURCE, "snippet.tsx", REPO)
    expect(wrappers).toEqual([
      ...groups.map(({ bases, code }) => ({
        type: "baseCode",
        data: { hName: "div", hProperties: { dataBases: bases.join(" ") } },
        children: [
          { type: "code", lang: "tsx", meta: "showLineNumbers", value: code },
        ],
      })),
      // React Aria readers get a note instead of made-up code.
      {
        type: "baseCode",
        data: { hName: "div", hProperties: { dataBases: "aria" } },
        children: [
          {
            type: "paragraph",
            // No <CodePreview> in this tree to point at.
            children: [{ type: "text", value: NO_ARIA_SNIPPET_NO_EXAMPLE }],
          },
        ],
      },
    ])
  })

  const note = (value: string) => ({
    type: "baseCode",
    data: { hName: "div", hProperties: { dataBases: "aria" } },
    children: [{ type: "paragraph", children: [{ type: "text", value }] }],
  })

  it("hides shadcn and row-menu code from React Aria without an import", async () => {
    const preview = { type: "mdxJsxFlowElement", name: "CodePreview" }
    for (const value of [
      `<Button onClick={save}>Save</Button>\n`,
      `<DropdownMenuContent align="end" />\n`,
      `<RowMenuItem onClick={edit}>Edit</RowMenuItem>\n`,
    ]) {
      const code = { type: "code", lang: "tsx", value }
      const tree = { type: "root", children: [preview, code] }
      await remarkBaseCode({ root: REPO })(tree)
      // Other bases get the very same code node.
      expect(tree.children).toEqual([
        preview,
        {
          type: "baseCode",
          data: {
            hName: "div",
            hProperties: { dataBases: "base radix ui-sdk" },
          },
          children: [code],
        },
        note(NO_ARIA_SNIPPET),
      ])
    }
  })

  it("points at the example pages where the page has no example", async () => {
    const tree = {
      type: "root",
      children: [{ type: "code", lang: "tsx", value: `<Button />\n` }],
    }
    await remarkBaseCode({ root: REPO })(tree)
    expect(tree.children.at(-1)).toEqual(note(NO_ARIA_SNIPPET_NO_EXAMPLE))
  })

  it("gives UI SDK readers a note for a shape UI SDK writes differently", async () => {
    const preview = { type: "mdxJsxFlowElement", name: "CodePreview" }
    const code = {
      type: "code",
      lang: "tsx",
      value: `<Calendar onSelect={f} />\n`,
    }
    const tree = { type: "root", children: [preview, code] }
    await remarkBaseCode({ root: REPO })(tree)
    expect(tree.children.slice(1)).toEqual([
      {
        type: "baseCode",
        data: { hName: "div", hProperties: { dataBases: "base radix" } },
        children: [code],
      },
      note(NO_ARIA_SNIPPET),
      {
        ...note(noSnippetNote("ui-sdk", true)),
        data: { hName: "div", hProperties: { dataBases: "ui-sdk" } },
      },
    ])
  })

  it("leaves Niko Table-only code alone", async () => {
    const code = {
      type: "code",
      lang: "tsx",
      value: `<DataTableAside side="right"><TableCell onClick={f} /></DataTableAside>\n`,
    }
    const tree = { type: "root", children: [code] }
    await remarkBaseCode({ root: REPO })(tree)
    expect(tree.children).toEqual([code])
  })
})

/** Every docs page (md/mdx) under src/content/docs. */
function docPages(dir = join(REPO, "src/content/docs")): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return docPages(path)
    return /\.mdx?$/.test(entry.name) ? [path] : []
  })
}

// Code that differs per base: the block must import it from components/ui,
// or no base gets its own version.
const BASE_SHAPED = [
  /\bindeterminate=/,
  /<(PopoverTrigger|TooltipTrigger|DropdownMenuTrigger|ContextMenuTrigger|DialogTrigger|DialogClose|SheetClose)\b[^>]*?\brender=/,
  /<(CommandInput|CommandItem)\b/,
]

describe("docs code blocks", () => {
  it("import from components/ui wherever the code differs by base", () => {
    const misses = docPages().flatMap(page =>
      [
        ...readFileSync(page, "utf8").matchAll(
          /^```(?:tsx|jsx)\b[^\n]*\n([\s\S]*?)^```/gm,
        ),
      ]
        .map(([, code]) => code)
        .filter(
          code =>
            BASE_SHAPED.some(shape => shape.test(code)) &&
            !code.includes("@/components/ui/"),
        )
        .map(code => `${page.slice(REPO.length + 1)}: ${code.slice(0, 60)}`),
    )
    expect(misses).toEqual([])
  })
})
