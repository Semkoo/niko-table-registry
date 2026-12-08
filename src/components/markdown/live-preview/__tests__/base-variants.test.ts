/**
 * The live previews run every base: scripts/vite-base-variants.mjs compiles
 * `example.tsx?base=<b>` against src/previews/<b>/ui, on Radix from its own
 * tree (src/registry/bases/radix), elsewhere with the registry's per-base
 * adapters, rewritten as the registry build does. Checks the resolver, that each base's ui folder holds what
 * its previews import (scripts/sync-preview-ui.mjs; `--check` compares the
 * contents with the shadcn CLI), and that no copy still says previews run
 * Base UI only. `pnpm test:previews` renders them all in a browser.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import {
  baseOf,
  baseVariants,
  rewriteForBasePlugin,
  swapFor,
  tag,
} from "../../../../../scripts/vite-base-variants.mjs"
import {
  PREVIEW_STYLES,
  SHARED_UI,
  previewUiNames,
} from "../../../../../scripts/sync-preview-ui.mjs"

const REPO = join(__dirname, "../../../../..")
const at = (path: string) => join(REPO, path)

describe("base variant resolver", () => {
  it("reads the base off an id", () => {
    expect(baseOf(`${at("src/a.tsx")}?base=radix`)).toBe("radix")
    expect(baseOf(`${at("src/a.tsx")}?v=1&base=ui-sdk`)).toBe("ui-sdk")
    expect(baseOf(at("src/a.tsx"))).toBeUndefined()
    expect(baseOf(undefined)).toBeUndefined()
  })

  it("swaps shadcn ui for the base's copy when it has one", () => {
    expect(swapFor(REPO, "radix", "@/components/ui/badge")).toBe(
      at("src/previews/radix/ui/badge.tsx"),
    )
    // Niko Table ships table.tsx the same on every base.
    expect(swapFor(REPO, "radix", "@/components/ui/table")).toBeUndefined()
  })

  it("swaps an adapter for the registry's per-base file", () => {
    expect(
      swapFor(REPO, "aria", "@/components/niko-table/adapters/button"),
    ).toBe(at("registry-aria/niko-table/adapters/button.tsx"))
    // The Radix build has no adapter folder.
    expect(
      swapFor(REPO, "radix", "@/components/niko-table/adapters/popover"),
    ).toBeUndefined()
  })

  it("rewrites files compiled for its base only", () => {
    const plugin = rewriteForBasePlugin("radix", { repo: REPO })
    const code = `import { PopoverTrigger } from "@/components/ui/popover"\nexport const x = <PopoverTrigger render={<b />}>go</PopoverTrigger>\n`
    const out = plugin.transform(code, `${at("src/a.tsx")}?base=radix`)
    expect(out?.code).toContain(`<PopoverTrigger asChild><b>go</b>`)
    expect(plugin.transform(code, at("src/a.tsx"))).toBeNull()
    expect(plugin.transform(code, `${at("src/a.tsx")}?base=aria`)).toBeNull()
    expect(
      rewriteForBasePlugin("radix", { tagged: false }).transform(
        code,
        at("src/a.tsx"),
      )?.code,
    ).toContain("asChild")
  })

  it("points a file at the base's adapters, never an adapter itself", () => {
    const plugin = rewriteForBasePlugin("aria", { repo: REPO })
    const code = `import { Button } from "@/components/ui/button"\n`
    expect(
      plugin.transform(code, `${at("src/a.tsx")}?base=aria`)?.code,
    ).toContain(`from "@/components/niko-table/adapters/button"`)
    for (const own of [
      "registry-aria/niko-table/adapters/button.tsx",
      "src/previews/aria/ui/calendar.tsx",
      "src/components/ui/calendar.tsx",
    ])
      expect(plugin.transform(code, `${at(own)}?base=aria`)).toBeNull()
  })

  it("runs a base with its own tree on that tree", () => {
    expect(
      swapFor(REPO, "radix", "@/components/niko-table/core/data-table"),
    ).toBe(at("src/registry/bases/radix/niko-table/core/data-table.tsx"))
    expect(swapFor(REPO, "radix", "@/components/niko-table/types")).toBe(
      at("src/registry/bases/radix/niko-table/types.ts"),
    )
    // React Aria still rewrites the Base UI source.
    expect(
      swapFor(REPO, "aria", "@/components/niko-table/core/data-table"),
    ).toBeUndefined()
  })

  it("leaves Base UI and everything else alone", () => {
    expect(swapFor(REPO, "base", "@/components/ui/badge")).toBeUndefined()
    expect(swapFor(REPO, "radix", "react")).toBeUndefined()
  })

  it("carries the base to project source files only", () => {
    expect(tag(REPO, at("src/lib/utils.ts"), "aria")).toBe(
      `${at("src/lib/utils.ts")}?base=aria`,
    )
    const dep = at("node_modules/radix-ui/dist/index.mjs")
    expect(tag(REPO, dep, "aria")).toBe(dep)
    expect(tag(REPO, at("src/styles/global.css"), "aria")).toBe(
      at("src/styles/global.css"),
    )
    expect(tag(REPO, `${at("src/a.tsx")}?raw`, "aria")).toBe(
      `${at("src/a.tsx")}?raw`,
    )
    expect(tag(REPO, "/elsewhere/a.tsx", "aria")).toBe("/elsewhere/a.tsx")
  })

  it("resolves a graph that starts at ?base= and stays on it", async () => {
    const plugin = baseVariants({ repo: REPO })
    const resolved: Record<string, string> = {
      "./example.tsx": at("src/registry/x/example.tsx"),
      "@/lib/utils": at("src/lib/utils.ts"),
      react: at("node_modules/react/index.js"),
    }
    const ctx = {
      resolve: async (source: string) => ({ id: resolved[source]! }),
    }
    const resolveId = (source: string, importer?: string) =>
      plugin.resolveId.call(ctx, source, importer, {})

    expect(
      await resolveId("./example.tsx?base=radix", at("src/loader.ts")),
    ).toEqual({
      id: `${at("src/registry/x/example.tsx")}?base=radix`,
    })
    const importer = `${at("src/registry/x/example.tsx")}?base=radix`
    expect(await resolveId("@/components/ui/card", importer)).toBe(
      `${at("src/previews/radix/ui/card.tsx")}?base=radix`,
    )
    expect(await resolveId("@/lib/utils", importer)).toEqual({
      id: `${at("src/lib/utils.ts")}?base=radix`,
    })
    expect(await resolveId("react", importer)).toEqual({
      id: at("node_modules/react/index.js"),
    })
    // No base in play: Vite resolves as usual.
    expect(await resolveId("@/components/ui/card", at("src/a.tsx"))).toBeNull()
  })
})

describe("per-base shadcn ui for the previews", () => {
  for (const base of Object.keys(PREVIEW_STYLES)) {
    const dir = at(`src/previews/${base}/ui`)
    it(`${base} has every component its previews import`, () => {
      const have = new Set(
        readdirSync(dir).map(file => file.replace(/\.tsx$/, "")),
      )
      const missing = previewUiNames(base).filter(name => !have.has(name))
      // A ui file importing another ui file needs it here too, or shared.
      for (const file of readdirSync(dir))
        for (const [, name] of readFileSync(join(dir, file), "utf8").matchAll(
          /from "@\/components\/ui\/([a-z-]+)"/g,
        ))
          if (!have.has(name!) && !SHARED_UI.has(name!))
            missing.push(`${name} (from ${file})`)
      expect(missing).toEqual([])
    })
  }
})

function files(dir: string): string[] {
  return readdirSync(dir).flatMap(entry => {
    const full = join(dir, entry)
    if (statSync(full).isDirectory())
      return entry === "__tests__" ? [] : files(full)
    return /\.(astro|tsx?|mdx)$/.test(entry) ? [full] : []
  })
}

describe("previews run the picked base", () => {
  it("no copy says the preview runs Base UI only", () => {
    const offenders = files(at("src"))
      .filter(path => /preview runs Base UI/i.test(readFileSync(path, "utf8")))
      .map(path => path.slice(REPO.length + 1))
    expect(offenders).toEqual([])
  })

  it("every live preview goes through BasePreview", () => {
    expect(
      existsSync(at("src/components/markdown/live-preview/base-preview.tsx")),
    ).toBe(true)
    for (const path of [
      "src/components/markdown/code-preview/_code-preview-internal.tsx",
      "src/components/blocks/block-view.tsx",
    ])
      expect(readFileSync(at(path), "utf8")).toContain("<BasePreview")
  })
})
