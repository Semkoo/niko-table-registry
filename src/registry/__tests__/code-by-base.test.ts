/**
 * The docs show each base's real code (scripts/code-by-base.mjs): Base UI and
 * Radix with the adapters written in, React Aria and UI SDK with their own
 * adapter imports.
 */
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { codeByBase } from "../../../scripts/code-by-base.mjs"
import { remarkBaseCode } from "../../../scripts/remark-base-code.mjs"

const REPO = join(__dirname, "../../..")

const SOURCE = `import { Button } from "@/components/niko-table/adapters/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/niko-table/adapters/popover"

export function Demo() {
  return (
    <Popover>
      <PopoverTrigger render={<Button />}>Open</PopoverTrigger>
      <PopoverContent>Hi</PopoverContent>
    </Popover>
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
      "aria",
      "base",
      "radix",
      "ui-sdk",
    ])
    const codes = groups.map(group => group.code)
    expect(new Set(codes).size).toBe(codes.length)

    const base = groupOf(groups, "base").code
    expect(base).toContain("render=")
    expect(base).toContain("@/components/ui/popover")
    expect(base).not.toContain("niko-table/adapters")

    const radix = groupOf(groups, "radix").code
    expect(radix).toContain("asChild")
    expect(radix).not.toContain("niko-table/adapters")

    expect(groupOf(groups, "aria").code).toContain(
      "niko-table/adapters/popover",
    )
  })

  it("leaves code without adapters alone, in one group", async () => {
    const code = `import { Badge } from "@/components/ui/badge"\n`
    expect(await codeByBase(code, "demo.tsx", REPO)).toEqual([
      { bases: ["base", "radix", "aria", "ui-sdk"], code },
    ])
  })

  it("throws on a snippet it cannot rewrite", async () => {
    await expect(
      codeByBase(
        `import Button from "@/components/niko-table/adapters/button"\n`,
        "demo.tsx",
        REPO,
      ),
    ).rejects.toThrow(/demo\.tsx:1/)
  })
})

describe("remarkBaseCode", () => {
  it("swaps a tsx block that imports an adapter for one block per group", async () => {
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
    expect(wrappers).toEqual(
      groups.map(({ bases, code }) => ({
        type: "baseCode",
        data: { hName: "div", hProperties: { dataBases: bases.join(" ") } },
        children: [
          { type: "code", lang: "tsx", meta: "showLineNumbers", value: code },
        ],
      })),
    )
  })
})
