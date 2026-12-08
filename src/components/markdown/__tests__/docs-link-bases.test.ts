import { existsSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { baseLinks } from "../docs-link-bases"

const BASES = ["base", "radix", "aria", "ui-sdk"]
const REPO = join(__dirname, "../../../..")
const GH = "https://github.com/o/r/blob/main"
const onDisk = (path: string) => existsSync(join(REPO, path))

describe("DocsLink links per base", () => {
  it("links a file every tree has once per base", () => {
    const file = "niko-table/core/data-table-structure.tsx"
    expect(
      baseLinks(`${GH}/src/registry/bases/base/${file}`, BASES, onDisk),
    ).toEqual([
      { bases: "base", href: `${GH}/src/registry/bases/base/${file}` },
      { bases: "radix", href: `${GH}/src/registry/bases/radix/${file}` },
      { bases: "aria", href: `${GH}/src/registry/bases/aria/${file}` },
      { bases: "ui-sdk", href: `${GH}/src/registry/bases/ui-sdk/${file}` },
    ])
  })

  it("keeps one unmarked link for a file only Base UI has", () => {
    const href = `${GH}/src/registry/bases/base/niko-table/README.md`
    expect(baseLinks(href, BASES, onDisk)).toEqual([{ bases: undefined, href }])
  })

  it("shows the Base UI link to a base that lacks the file", () => {
    const href = `${GH}/src/registry/bases/base/x.tsx#L4`
    const links = baseLinks(href, BASES, path => path.includes("/radix/"))
    expect(links).toEqual([
      { bases: "base aria ui-sdk", href },
      { bases: "radix", href: `${GH}/src/registry/bases/radix/x.tsx#L4` },
    ])
  })

  it("leaves other links alone", () => {
    const href = "https://skills.sh/x"
    expect(baseLinks(href, BASES, onDisk)).toEqual([{ bases: undefined, href }])
  })
})
