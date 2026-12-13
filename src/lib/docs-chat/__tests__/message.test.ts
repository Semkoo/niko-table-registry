import { describe, expect, it } from "vitest"
import {
  inventedNames,
  isLooping,
  trimLoop,
  copyTarget,
  parseBlocks,
  parseInline,
  proseOnly,
  startsCode,
  withoutThinking,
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

describe("proseOnly", () => {
  it("stops at the first code block and drops the line that led to it", () => {
    expect(
      proseOnly(
        "Set `meta.label`. Do it like this:\n\n```tsx\n<A />\n```\nMore",
      ),
    ).toBe("Set `meta.label`.")
    expect(proseOnly("You need to:\n- Add X\n\nFor instance:\n```tsx")).toBe(
      "You need to:\n- Add X",
    )
    expect(proseOnly("1. Import it:\n   ```tsx\n   import x")).toBe("")
    expect(proseOnly("You need to:\n\n1. Import it:\n```tsx")).toBe("")
    expect(proseOnly("No code here:")).toBe("No code here:")
  })
  it("keeps counting steps after a code block", () => {
    expect(parseBlocks("2. Render it")).toMatchObject([{ start: 2 }])
  })
})

it("shows no raw backticks inside bold text", () => {
  expect(parseInline("**Add `X`**")).toEqual([{ type: "bold", text: "Add X" }])
})

it("flags an install name that is not in the registry", () => {
  const known = new Set(["@niko-table/data-table"])
  expect(
    inventedNames(
      "Install @niko-table/data-table, then `@niko-table/server-nuqs`.",
      known,
    ),
  ).toEqual(["@niko-table/server-nuqs"])
})

it("keeps a sentence with inline triple backticks: that is not a code block", () => {
  const text = "Use ```DataTableMagicHeight``` for height.\nThen scroll."
  expect(splitMessage(text)).toEqual([{ type: "text", text }])
  expect(proseOnly(text)).toBe(text)
  expect(inventedNames(proseOnly(text), new Set())).toEqual([
    "DataTableMagicHeight",
  ])
  const spaced = "Use ``` DataTable ``` for height.\nThen scroll."
  expect(splitMessage(spaced)).toEqual([{ type: "text", text: spaced }])
  expect(startsCode(spaced)).toBe(false)
})

it("finds a fence with a longer run, and one that ends a line", () => {
  for (const fence of [
    "See:\n\n````tsx\n<A />\n````",
    "See: ```tsx\n<A />\n```",
  ]) {
    expect(startsCode(fence)).toBe(true)
    expect(splitMessage(fence)[1]).toEqual({
      type: "code",
      lang: "tsx",
      code: "<A />",
    })
    expect(proseOnly(`Add it. ${fence}`)).toBe("Add it.")
  }
})

it("drops the thinking block, however it is cut into chunks", async () => {
  const run = async (chunks: string[]) => {
    async function* source() {
      yield* chunks
    }
    let out = ""
    for await (const c of withoutThinking(source())) out += c
    return out
  }
  expect(
    await run(["<thi", "nk>\n", "\n</think>", "\n\n", "Hi ", "there"]),
  ).toBe("Hi there")
  expect(await run(["<b", "> is fine"])).toBe("<b> is fine")
  expect(await run(["No ", "tags"])).toBe("No tags")
})
