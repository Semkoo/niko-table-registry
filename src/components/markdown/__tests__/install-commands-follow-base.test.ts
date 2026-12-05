/**
 * Every Niko Table install command on the site follows the base picker.
 * Base-aware pieces: `CliCommandCode` (one command, or one per base),
 * `InstallBar` given `urlInstallCommands(...)`, and `CliInstallSteps`. A
 * command typed anywhere else (a raw code fence, a hard-coded bar or URL)
 * would show the Base UI install to a reader who picked another base.
 */
import { readFileSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const SRC = join(__dirname, "../../..")

function files(dir: string, ext: RegExp): string[] {
  return readdirSync(dir).flatMap(entry => {
    const full = join(dir, entry)
    if (statSync(full).isDirectory())
      return entry === "__tests__" ? [] : files(full, ext)
    return ext.test(entry) ? [full] : []
  })
}

const rel = (path: string) => path.slice(SRC.length + 1)

/** A Niko Table install: by namespace or by registry URL. */
const INSTALL = /add @niko-table\/|niko-table\.com\/r\//

/** Code fences that explain the `registries` setup, not an install. */
const REGISTRIES_FENCES: Record<string, string> = {
  "content/docs/index.mdx": "components.json registries line",
  "content/docs/getting-started/installation.mdx":
    "components.json registries line",
  "content/docs/niko-table/introduction.mdx": "components.json registries line",
  "content/docs/data-grid/introduction.mdx": "components.json registries line",
}

describe("install commands follow the base picker", () => {
  it("docs code fences hold no install command", () => {
    const offenders = files(join(SRC, "content/docs"), /\.mdx$/).flatMap(
      path => {
        const fences = [
          ...readFileSync(path, "utf8").matchAll(/```[^\n]*\n([\s\S]*?)```/g),
        ]
          .map(m => m[1]!)
          .filter(code => INSTALL.test(code))
        if (!fences.length) return []
        const reason = REGISTRIES_FENCES[rel(path)]
        // An allowlisted page may only show the `{style}` registries line.
        const ok =
          reason != null &&
          fences.every(code =>
            code
              .split("\n")
              .filter(line => INSTALL.test(line))
              .every(line => line.includes("/r/{style}/{name}.json")),
          )
        return ok ? [] : [rel(path)]
      },
    )
    expect(offenders).toEqual([])
  })

  it("docs install commands go through CliCommandCode", () => {
    const offenders = files(join(SRC, "content/docs"), /\.mdx$/).flatMap(path =>
      readFileSync(path, "utf8")
        .replace(/```[\s\S]*?```/g, "")
        .split("\n")
        .map((line, i) => ({ line, i }))
        .filter(
          ({ line }) =>
            /shadcn@latest add @niko-table\//.test(line) &&
            !line.trimStart().startsWith("<CliCommandCode") &&
            !line.trimStart().startsWith("command="),
        )
        .map(({ i }) => `${rel(path)}:${i + 1}`),
    )
    expect(offenders).toEqual([])
  })

  it("components and pages build install commands with the shared helpers", () => {
    const offenders = [
      ...files(join(SRC, "components"), /\.(astro|tsx?)$/),
      ...files(join(SRC, "pages"), /\.(astro|tsx?)$/),
    ]
      .filter(path => !path.endsWith("base-switch/bases.ts"))
      .flatMap(path => {
        const lines = readFileSync(path, "utf8").split("\n")
        return lines
          .map((line, i) => ({ line, i }))
          .filter(({ line, i }) => {
            if (!INSTALL.test(line)) return false
            // The `{style}` registries line is the same on every base.
            if (line.includes("/r/{style}/{name}.json")) return false
            // A namespace command handed to CliCommandCode (same on every
            // base through the `registries` line).
            const before = lines.slice(Math.max(0, i - 3), i + 1).join("\n")
            return !(
              /add @niko-table\//.test(line) &&
              before.includes("<CliCommandCode")
            )
          })
          .map(({ i }) => `${rel(path)}:${i + 1}`)
      })
    expect(offenders).toEqual([])
  })
})
