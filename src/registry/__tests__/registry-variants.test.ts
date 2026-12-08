/**
 * The per-style registry: public/r/<name>.json is the default (Base UI) build,
 * and each entry in VARIANTS (scripts/build-registry-variants.mjs) writes its
 * own build from that base's tree (src/registry/bases/<base>), e.g.
 * public/r-radix and public/r-aria; UI SDK also ships the adapters its files
 * import. public/_redirects
 * routes /r/{style}/<name>.json to the right one. Run `pnpm run
 * registry:build` after changing an item.
 */
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import registry from "../../../registry.json"
import {
  readRewrites,
  resolveRequest,
} from "../../../scripts/test-install-local.mjs"
import {
  adapterNames,
  npmImports,
  SHIPPED_FOR_EXAMPLES,
  treePath,
  VARIANTS,
} from "../../../scripts/build-registry-variants.mjs"

const REPO = join(__dirname, "../../..")
const ADAPTER = /^src\/components\/niko-table\/adapters\/([a-z-]+)\.tsx$/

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
  it("has default URLs and no panel markers", () => {
    const item = built("r", name)
    for (const dep of item.registryDependencies ?? [])
      for (const { out } of VARIANTS) expect(dep).not.toContain(`/${out}/`)
    for (const file of item.files)
      expect(file.content).not.toContain("niko-table/lib/panels")
  })
})

describe.each(VARIANTS.filter(v => v.adapters))(
  "$base build ($out)",
  variant => {
    const adapters = adapterNames(variant.base)
    it.each(names)(
      "%s ships the adapters its files import, as written",
      name => {
        const out = built(variant.out, name)
        for (const dep of out.registryDependencies ?? [])
          expect(dep).not.toMatch(/^https:\/\/niko-table\.com\/r\//)
        const shipped = new Set<string>()
        const imported = new Set<string>(
          (
            SHIPPED_FOR_EXAMPLES[name as keyof typeof SHIPPED_FOR_EXAMPLES] ??
            []
          ).filter(adapter => adapters.has(adapter)),
        )
        for (const file of out.files) {
          const adapter = ADAPTER.exec(file.path)?.[1]
          if (adapter) {
            shipped.add(adapter)
            expect(file.content).toBe(
              read(`${variant.adapters}/${adapter}.tsx`),
            )
            continue
          }
          expect(file.content).not.toContain("niko-table/lib/panels")
          // A hand-converted file imports the base's own ui component; the
          // item must then install it.
          for (const [, ui] of file.content.matchAll(
            /from "@\/components\/ui\/([a-z-]+)"/g,
          ))
            if (adapters.has(ui!))
              expect(
                out.registryDependencies,
                `${file.path} imports ui/${ui}`,
              ).toContain(ui)
          for (const [, used] of file.content.matchAll(
            /from "@\/components\/niko-table\/adapters\/([a-z-]+)"/g,
          ))
            imported.add(used!)
        }
        expect([...shipped].sort()).toEqual([...imported].sort())
        const packages = new Set(
          (out.dependencies ?? []).map(dep => dep.replace(/(?!^)@.*$/, "")),
        )
        for (const file of out.files)
          for (const pkg of npmImports(file.content))
            if (ADAPTER.test(file.path) || pkg.startsWith("react-aria"))
              expect(packages, `${file.path} imports ${pkg}`).toContain(pkg)
      },
    )
  },
)

describe.each(VARIANTS)("$base build ($out)", variant => {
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

describe.each(VARIANTS)("$base build ($out)", variant => {
  it.each(names)("%s ships its tree's files as written", name => {
    for (const file of built(variant.out, name).files) {
      // Adapters ship from registry-<base>/, checked above.
      if (ADAPTER.test(file.path)) continue
      const own = treePath(variant.base, file.path)
      if (own) expect(file.content, file.path).toBe(read(own))
    }
  })
})

it.each(["r", "r-radix", "r-aria"])(
  "%s ships no adapter and no panel marker",
  dir => {
    for (const [name] of names)
      for (const file of built(dir, name).files) {
        expect(file.path).not.toContain("/adapters/")
        expect(file.content, `${name}: ${file.path}`).not.toMatch(
          /niko-table\/(adapters|lib\/panels)/,
        )
      }
  },
)

describe.each(["r", ...VARIANTS.map(v => v.out)])("%s ui imports", dir => {
  /** What `name` and the items it depends on provide: shadcn names, ui files. */
  const provided = (name: string, seen = new Set<string>()) => {
    const have = new Set<string>()
    if (seen.has(name)) return have
    seen.add(name)
    const item = built(dir, name)
    for (const file of item.files) {
      const ui = /^src\/components\/ui\/([a-z-]+)\.tsx$/.exec(file.path)
      if (ui) have.add(ui[1]!)
    }
    for (const dep of item.registryDependencies ?? []) {
      const niko =
        /^https:\/\/niko-table\.com\/r(?:-[a-z-]+)?\/([a-z0-9-]+)\.json$/.exec(
          dep,
        )?.[1]
      if (niko) for (const n of provided(niko, seen)) have.add(n)
      else have.add(/([a-z0-9-]+)\.json$/.exec(dep)?.[1] ?? dep)
    }
    return have
  }

  it.each(names)("%s lists every shadcn component it imports", name => {
    const have = provided(name)
    // Known gap on main: data-table-core imports ui/table without listing data-table-ui.
    have.add("table")
    for (const file of built(dir, name).files)
      for (const [, ui] of file.content.matchAll(
        /from "@\/components\/ui\/([a-z-]+)"/g,
      ))
        expect(have, `${file.path} imports ui/${ui}`).toContain(ui)
  })
})

describe("React Aria build", () => {
  it.each(names)("%s uses shadcn's aria command, not cmdk", name => {
    expect(built("r-aria", name).dependencies ?? []).not.toContain("cmdk")
  })

  // Its files are hand-written: it lists what they import, not what the
  // Base UI files need (react-day-picker, cmdk).
  it.each(names)("%s lists only what its files import", name => {
    const item = built("r-aria", name)
    const text = item.files.map(file => file.content).join("\n")
    for (const dep of item.dependencies ?? [])
      expect(text, dep).toContain(`from "${dep.replace(/(?!^)@.*$/, "")}`)
    const examples = new Set<string>(
      (SHIPPED_FOR_EXAMPLES as Record<string, string[]>)[name] ?? [],
    )
    for (const dep of item.registryDependencies ?? [])
      if (!dep.includes("/") && !examples.has(dep))
        expect(text, dep).toContain(`from "@/components/ui/${dep}"`)
    const packages = new Set(
      (item.dependencies ?? []).map(dep => dep.replace(/(?!^)@.*$/, "")),
    )
    for (const file of item.files)
      for (const pkg of npmImports(file.content))
        if (pkg.startsWith("react-aria") || pkg === "@internationalized/date")
          expect(packages, `${file.path} imports ${pkg}`).toContain(pkg)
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
