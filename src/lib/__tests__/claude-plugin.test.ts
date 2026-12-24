import { globSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { expect, it } from "vitest"
import { buildClaudePluginSkills } from "../../../scripts/build-claude-plugin.mjs"

const plugin = join(import.meta.dirname, "../../../claude-plugin")
const files = globSync("{**/*,.claude-plugin/*}", { cwd: plugin }).filter(f =>
  statSync(join(plugin, f)).isFile(),
)
const skills: Record<string, string> = buildClaudePluginSkills()

it("ships the current skills (if not: pnpm registry:build)", () => {
  const shipped = Object.fromEntries(
    globSync("**/*", { cwd: join(plugin, "skills") })
      .filter(f => statSync(join(plugin, "skills", f)).isFile())
      .map(f => [f, readFileSync(join(plugin, "skills", f), "utf8")]),
  )
  expect(shipped).toEqual(skills)
})

// What Claude's plugin directory accepts from an organization that is not
// Verified: text and images, with at most 500 KiB of text.
it("has only files Claude's plugin directory accepts", () => {
  expect(files.filter(f => !/(\.(md|json|png)|LICENSE)$/.test(f))).toEqual([])
  const text = files.filter(f => !f.endsWith(".png"))
  const bytes = text.reduce((n, f) => n + statSync(join(plugin, f)).size, 0)
  expect(bytes).toBeLessThan(500 * 1024)
})

it("lists its skills in the README and names no skill it does not have", () => {
  const readme = readFileSync(join(plugin, "README.md"), "utf8")
  const names = [...new Set(Object.keys(skills).map(f => f.split("/")[0]))]
  expect(names.length).toBeGreaterThan(0)
  expect(names.filter(name => !readme.includes(`\`${name}\``))).toEqual([])
  expect(Object.values(skills).join("")).not.toContain("niko-table-artifacts")
})

// The directory refuses a plugin that has Claude download code, or follow
// instructions it reads on the web.
it("leaves installs to the user and brings its own examples", () => {
  for (const [path, text] of Object.entries(skills)) {
    if (!path.endsWith("/SKILL.md")) continue
    if (/npx |npm install|package manager/.test(text))
      expect(text, path).toContain("The user runs the install commands")
    const skill = path.split("/")[0]
    for (const [, name] of text.matchAll(/`references\/([\w-]+\.md)`/g))
      expect(skills).toHaveProperty([`${skill}/references/${name}`])
    const pages = text.match(
      /(?<!for the user: )https:\/\/niko-table\.com[^\s"`]*/g,
    )
    expect(
      pages?.filter(url => !url.includes("/r/{style}/")) ?? [],
      path,
    ).toEqual([])
  }
  expect(skills["niko-data-grid/references/validation-grid.md"]).toContain(
    "It also needs `npm install zod`",
  )
})
