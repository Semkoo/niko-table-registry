import { describe, expect, it } from "vitest"
import { copyTarget, splitMessage } from "../message"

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
