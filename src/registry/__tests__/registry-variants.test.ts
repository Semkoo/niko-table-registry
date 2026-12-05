/**
 * The per-style registry: public/r/<name>.json is the default (Base UI) build,
 * and each entry in VARIANTS (scripts/build-registry-variants.mjs) writes its
 * own build, e.g. public/r-radix and public/r-aria, with that base's
 * primitives swapped in. public/_redirects routes /r/{style}/<name>.json to
 * the right one. Run `pnpm run registry:build` after changing an item.
 */
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import registry from "../../../registry.json"
import {
  readRewrites,
  resolveRequest,
} from "../../../scripts/test-install-local.mjs"
import {
  npmImports,
  VARIANTS,
} from "../../../scripts/build-registry-variants.mjs"

const REPO = join(__dirname, "../../..")
const PRIMITIVE = /^src\/components\/niko-table\/primitives\/([a-z-]+\.tsx)$/

type BuiltItem = {
  registryDependencies?: string[]
  dependencies?: string[]
  files: { path: string; content: string }[]
}

const read = (path: string) => readFileSync(join(REPO, path), "utf8")
const built = (dir: string, name: string): BuiltItem =>
  JSON.parse(read(`public/${dir}/${name}.json`))
const names = registry.items.map(item => [item.name] as const)

describe.each(names)("%s default build", name => {
  it("ships the source primitives and default URLs", () => {
    const item = built("r", name)
    for (const file of item.files)
      if (PRIMITIVE.test(file.path)) expect(file.content).toBe(read(file.path))
    for (const dep of item.registryDependencies ?? [])
      for (const { out } of VARIANTS) expect(dep).not.toContain(`/${out}/`)
  })
})

describe.each(VARIANTS)("$base build ($out)", variant => {
  const swapped = (file: string) =>
    existsSync(join(REPO, variant.primitives, file))

  it.each(names)("%s swaps only the primitives", name => {
    expect(existsSync(join(REPO, `public/${variant.out}/${name}.json`))).toBe(
      true,
    )
    const item = built("r", name)
    const out = built(variant.out, name)
    expect(out.files.map(f => f.path)).toEqual(item.files.map(f => f.path))
    out.files.forEach((file, i) => {
      const match = PRIMITIVE.exec(file.path)
      if (!match || (!variant.complete && !swapped(match[1])))
        return expect(file.content).toBe(item.files[i].content)
      expect(file.content).toBe(read(`${variant.primitives}/${match[1]}`))
      // A swap identical to the source file swaps nothing.
      expect(file.content, `${file.path} is swapped`).not.toBe(read(file.path))
    })
    for (const dep of out.registryDependencies ?? [])
      expect(dep).not.toMatch(/^https:\/\/niko-table\.com\/r\//)
    const packages = new Set(
      (out.dependencies ?? []).map(dep => dep.replace(/(?!^)@.*$/, "")),
    )
    for (const file of out.files)
      if (PRIMITIVE.test(file.path))
        for (const pkg of npmImports(file.content))
          expect(packages, `${file.path} imports ${pkg}`).toContain(pkg)
  })

  it(`is served at /r/${variant.base}-*/registry.json with its dependencies`, () => {
    const rewrites = readRewrites(read("public/_redirects"))
    const target = resolveRequest(
      rewrites,
      `/r/${variant.base}-nova/registry.json`,
    )
    expect(target).toBe(`/${variant.out}/registry.json`)
    const index: { items: (BuiltItem & { name: string })[] } = JSON.parse(
      read(`public${target}`),
    )
    expect(index.items.map(item => item.name)).toEqual(
      registry.items.map(item => item.name),
    )
    for (const item of index.items)
      expect(item.registryDependencies ?? []).toEqual(
        built(variant.out, item.name).registryDependencies ?? [],
      )
  })
})

describe("React Aria build", () => {
  it.each(names)("%s uses shadcn's aria command, not cmdk", name => {
    const aria = built("r-aria", name)
    if (aria.files.some(f => f.path.endsWith("/primitives/command.tsx")))
      expect(aria.registryDependencies).toContain("command")
    expect(aria.dependencies ?? []).not.toContain("cmdk")
  })
})

describe("npmImports", () => {
  it("finds runtime imports and re-exports, one statement at a time", () => {
    const source = [
      'import * as React from "react"',
      'import type { VariantProps } from "class-variance-authority"',
      "import {",
      "  fromDate,",
      "  type CalendarDate,",
      '} from "@internationalized/date/extra"',
      'import { cn } from "@/lib/utils"',
      'export { Command } from "cmdk"',
      "export { Button }",
    ].join("\n")
    expect([...npmImports(source)].sort()).toEqual([
      "@internationalized/date",
      "cmdk",
    ])
  })
})

describe("/r/{style}/{name}.json routing (public/_redirects)", () => {
  const rewrites = readRewrites(read("public/_redirects"))
  const STYLES = [
    "vega",
    "nova",
    "maia",
    "lyra",
    "mira",
    "luma",
    "rhea",
    "sera",
  ]

  it.each([
    ["new-york", "r-radix"],
    ["new-york-v4", "r-radix"],
    ["default", "r-radix"],
    ["radix-nova", "r-radix"],
    ["base-nova", "r"],
    ["aria-nova", "r-aria"],
    ["ui-sdk-nova", "r-ui-sdk"],
    ...STYLES.filter(s => s !== "nova").flatMap(s => [
      [`radix-${s}`, "r-radix"],
      [`aria-${s}`, "r-aria"],
      [`base-${s}`, "r"],
      [`ui-sdk-${s}`, "r-ui-sdk"],
    ]),
  ])("%s installs from %s", (style, dir) => {
    expect(resolveRequest(rewrites, `/r/${style}/data-table.json`)).toBe(
      `/${dir}/data-table.json`,
    )
  })

  it("leaves direct file URLs alone", () => {
    for (const dir of ["r", ...VARIANTS.map(v => v.out)])
      expect(resolveRequest(rewrites, `/${dir}/data-table.json`)).toBe(
        `/${dir}/data-table.json`,
      )
  })
})
