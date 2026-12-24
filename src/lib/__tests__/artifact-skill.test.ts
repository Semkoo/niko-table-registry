import { readFileSync } from "node:fs"
import { join } from "node:path"
import { expect, it } from "vitest"
import { buildArtifactComponents } from "../../../scripts/build-artifact-skill.mjs"

const assets = join(
  import.meta.dirname,
  "../../../.agents/skills/niko-table-artifacts/assets",
)
const shipped = readFileSync(join(assets, "components.json"), "utf8")

it("ships the current components (if not: pnpm registry:build)", () => {
  // Compared as a boolean: a diff of 1.3 MB is unreadable.
  expect(shipped === buildArtifactComponents()).toBe(true)
})

it("has every file its own code imports", () => {
  const files = JSON.parse(shipped) as Record<string, string>
  const app = readFileSync(join(assets, "template/src/App.tsx"), "utf8")
  const missing = [...Object.values(files), app]
    .flatMap(code => [
      ...code.matchAll(/^(?:import|export|\}).*? from "@\/([^"]+)"/gm),
    ])
    .map(m => `src/${m[1]}`)
    .filter(p => !files[`${p}.ts`] && !files[`${p}.tsx`])
  expect(missing).toEqual([])
})

// claude.ai adds `body { background: #fff; color: #000 }` outside any layer, which
// beats every layered rule and broke dark mode.
it("sets the body colors outside a CSS layer", () => {
  const css = readFileSync(join(assets, "template/src/index.css"), "utf8")
  expect(css).toMatch(/^body \{[^}]*@apply bg-background text-foreground;/m)
})
