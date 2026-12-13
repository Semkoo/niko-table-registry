import { describe, expect, it } from "vitest"
import {
  isLooping,
  trimLoop,
  copyTarget,
  parseBlocks,
  parseInline,
  splitMessage,
} from "../message"

describe("splitMessage", () => {
  it("splits prose and fenced code", () => {
    const parts = splitMessage(
      "Install it:\n```bash\nnpx shadcn@latest add @niko-table/data-table\n```\nThen use:\n```tsx\n<A />\n```",
    )
    expect(parts.map(p => p.type)).toEqual(["text", "code", "text", "code"])
    expect(parts[1]).toMatchObject({
      lang: "bash",
      code: "npx shadcn@latest add @niko-table/data-table",
    })
  })
  it("treats a fence still streaming as code", () => {
    expect(splitMessage("Try:\n```tsx\nconst a =")[1]).toMatchObject({
      type: "code",
      code: "const a =",
    })
  })
})

describe("copyTarget", () => {
  it("copies shell blocks as a command, tsx as TSX", () => {
    expect(
      copyTarget({ lang: "bash", code: "$ npx shadcn@latest add x" }),
    ).toEqual({ label: "Copy command", text: "npx shadcn@latest add x" })
    expect(
      copyTarget({ lang: "", code: "npx shadcn@latest add x" }).label,
    ).toBe("Copy command")
    expect(copyTarget({ lang: "typescript", code: "a" }).label).toBe("Copy TSX")
    expect(copyTarget({ lang: "tsx", code: "<A />" })).toEqual({
      label: "Copy TSX",
      text: "<A />",
    })
  })
})

describe("parseBlocks", () => {
  it("reads headings, lists and paragraphs", () => {
    const b = parseBlocks(
      "## Steps\n\n1. **Install** it\n2. Wire it\n   up now\n\n- a\n- b\n\nDone.",
    )
    expect(b.map(x => x.type)).toEqual(["h", "ol", "ul", "p"])
    expect(b[1]).toMatchObject({ items: ["**Install** it", "Wire it up now"] })
  })
  it("survives half-written text", () => {
    expect(() => parseBlocks("1.")).not.toThrow()
    expect(parseBlocks("- ")[0].type).toBe("p")
  })
})

describe("parseInline", () => {
  it("finds code, bold and safe links; leaves unclosed markers alone", () => {
    const n = parseInline(
      "Use `nuqs` and **URL** [docs](/examples) [x](javascript:alert(1)) **half",
    )
    expect(n.map(x => x.type)).toEqual([
      "text",
      "code",
      "text",
      "bold",
      "text",
      "link",
      "text",
    ])
    expect(n.at(-1)).toMatchObject({ type: "text" })
    expect(
      n.some(x => x.type === "link" && x.href.startsWith("javascript")),
    ).toBe(false)
  })
})

describe("loop guard", () => {
  const loop = "import {\n" + "  A,\n  B,\n".repeat(10)
  it("spots a repeating tail and trims it", () => {
    expect(isLooping(loop)).toBe(true)
    expect(isLooping("a\nb\nc\nd\ne\nf\ng\nh\ni\nj\nk\nl")).toBe(false)
    expect(
      trimLoop(
        `${"x1\nx2\nx3\nx4\nx5\nx6\nx7\nx8\nx9\nx10\nx11\nx12\nx13\n"}${loop}`,
      ).split("\n").length,
    ).toBeLessThan(30)
  })
})

describe("review fixes", () => {
  it("keeps shell variables when copying a command", () => {
    expect(
      copyTarget({ lang: "bash", code: "$HOME/bin/tool\n$ npx shadcn add x" })
        .text,
    ).toBe("$HOME/bin/tool\nnpx shadcn add x")
  })
  it("keeps a valid prefix that repeats structural lines before the loop", () => {
    const prefix = Array.from({ length: 14 }, (_, i) =>
      i % 2 ? "}" : `import a${i} from "a"`,
    ).join("\n")
    const loop = Array.from({ length: 14 }, (_, i) =>
      i % 2 ? "B," : "A,",
    ).join("\n")
    const out = trimLoop(`${prefix}\n${loop}`)
    expect(out.startsWith(prefix)).toBe(true)
    expect(out.endsWith("A,\nB,")).toBe(true)
  })
})
