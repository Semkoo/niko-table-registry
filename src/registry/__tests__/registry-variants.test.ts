/**
 * The per-style registry: public/r/<name>.json is the default (Base UI) build,
 * and each entry in VARIANTS (scripts/build-registry-variants.mjs) writes its
 * own build from that base's tree (src/registry/bases/<base>), e.g.
 * public/r-radix, public/r-aria and public/r-ui-sdk. public/_redirects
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
  npmImports,
  KEPT_FOR_EXAMPLES,
  treePath,
  VARIANTS,
} from "../../../scripts/build-registry-variants.mjs"

const REPO = join(__dirname, "../../..")
// Peers every React app already has.
const PEERS = new Set(["react", "react-dom"])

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
      const own = treePath(variant.base, file.path)
      if (own) expect(file.content, file.path).toBe(read(own))
    }
  })
})

it.each(["r", ...VARIANTS.map(v => v.out)])(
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

it.each([
  { base: "base", emptyRange: ": undefined" },
  { base: "radix", emptyRange: ": undefined" },
  { base: "aria", emptyRange: ": null" },
  { base: "ui-sdk", emptyRange: ": null" },
])(
  "$base date range pickers start with no selected range",
  ({ base, emptyRange }) => {
    for (const file of [
      "niko-table/filters/table-filter-menu.tsx",
      "niko-table/filters/table-inline-filter.tsx",
    ]) {
      const text = read(`src/registry/bases/${base}/${file}`)
      expect(text).toContain(emptyRange)
      expect(text).not.toContain("from: new Date(),")
      expect(text).not.toContain("to: new Date(),")
      expect(text).not.toContain("start: toCalendarValue(new Date()),")
      expect(text).not.toContain("end: toCalendarValue(new Date()),")
      expect(text).not.toContain(
        ': [toISODate(new Date()) ?? "", toISODate(new Date()) ?? ""]',
      )
    }
  },
)

/**
 * Installed on its own (`shadcn add @niko-table/<name>`), an item gets its own
 * files plus everything its Niko Table registryDependencies bring, transitively
 * (its closure). Every import in its files must resolve in that closure.
 */
describe.each(["r", ...VARIANTS.map(v => v.out)])("%s import graph", dir => {
  type Closure = { targets: Set<string>; ui: Set<string>; npm: Set<string> }
  const closure = (name: string, into?: Closure, seen = new Set<string>()) => {
    const have = into ?? { targets: new Set(), ui: new Set(), npm: new Set() }
    if (seen.has(name)) return have
    seen.add(name)
    const item = built(dir, name) as BuiltItem & {
      files: { target?: string }[]
    }
    for (const file of item.files) {
      // registry:ui files carry no target: shadcn puts them in components/ui.
      const target = file.target ?? file.path.replace(/^src\//, "")
      have.targets.add(target)
      const ui = /^components\/ui\/([a-z-]+)\.tsx$/.exec(target)
      if (ui) have.ui.add(ui[1]!)
    }
    for (const dep of item.dependencies ?? [])
      have.npm.add(dep.replace(/(?!^)@.*$/, ""))
    for (const dep of item.registryDependencies ?? []) {
      const niko =
        /^https:\/\/niko-table\.com\/r(?:-[a-z-]+)?\/([a-z0-9-]+)\.json$/.exec(
          dep,
        )?.[1]
      if (niko) closure(niko, have, seen)
      else have.ui.add(/([a-z0-9-]+)\.json$/.exec(dep)?.[1] ?? dep)
    }
    return have
  }
  /** Every module specifier a file names (`from "x"`, `import "x"`), type-only too. */
  const specifiers = (source: string) =>
    [...source.matchAll(/(?:\bfrom|^import) "([^"]+)"/gm)].map(m => m[1]!)
  const resolves = (targets: Set<string>, path: string) =>
    ["", ".ts", ".tsx", "/index.ts", "/index.tsx"].some(ext =>
      targets.has(path + ext),
    )

  it.each(names)("%s resolves every import in what it installs", name => {
    const have = closure(name)
    const missing: string[] = []
    for (const file of built(dir, name).files as {
      path: string
      target?: string
      content: string
    }[]) {
      const at = (file.target ?? file.path.replace(/^src\//, "")).split("/")
      const found = (spec: string) => {
        if (spec.startsWith(".")) {
          const parts = at.slice(0, -1)
          for (const part of spec.split("/"))
            if (part === "..") parts.pop()
            else if (part !== ".") parts.push(part)
          return resolves(have.targets, parts.join("/"))
        }
        if (spec.startsWith("@/components/ui/"))
          return have.ui.has(spec.slice("@/components/ui/".length))
        if (spec === "@/lib/utils") return true // shadcn init writes it
        if (spec.startsWith("@/")) return resolves(have.targets, spec.slice(2))
        const pkg = spec
          .split("/")
          .slice(0, spec.startsWith("@") ? 2 : 1)
          .join("/")
        // Type-only imports count: the app still needs the package to type-check.
        return PEERS.has(pkg) || have.npm.has(pkg)
      }
      for (const spec of specifiers(file.content))
        if (!found(spec)) missing.push(`${file.path} imports ${spec}`)
    }
    expect(missing).toEqual([])
  })
})

describe.each([
  { out: "r-aria", own: /^(react-aria|@internationalized\/date)/ },
  { out: "r-ui-sdk", own: /^@ui-sdk\// },
])("$out build", ({ out, own }) => {
  it.each(names)("%s uses shadcn's own command, not cmdk", name => {
    expect(built(out, name).dependencies ?? []).not.toContain("cmdk")
  })

  // Its files are hand-written: it lists what they import, not what the
  // Base UI files need (react-day-picker, cmdk).
  it.each(names)("%s lists only what its files import", name => {
    const item = built(out, name)
    const text = item.files.map(file => file.content).join("\n")
    for (const dep of item.dependencies ?? [])
      expect(text, dep).toContain(`from "${dep.replace(/(?!^)@.*$/, "")}`)
    const examples = new Set<string>(
      (KEPT_FOR_EXAMPLES as Record<string, string[]>)[name] ?? [],
    )
    for (const dep of item.registryDependencies ?? [])
      if (!dep.includes("/") && !examples.has(dep))
        expect(text, dep).toContain(`from "@/components/ui/${dep}"`)
    const packages = new Set(
      (item.dependencies ?? []).map(dep => dep.replace(/(?!^)@.*$/, "")),
    )
    for (const file of item.files)
      for (const pkg of npmImports(file.content))
        if (own.test(pkg))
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
