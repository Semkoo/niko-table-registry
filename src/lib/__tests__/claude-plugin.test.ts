import { existsSync, globSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { expect, it } from "vitest"

// .agents is also a Claude plugin. These are the limits Claude's directory sets:
// https://claude.com/docs/plugins/pre-submission-checklist
const plugin = join(import.meta.dirname, "../../../.agents")
const files = globSync("**/*", { cwd: plugin }).filter(f =>
  statSync(join(plugin, f)).isFile(),
)

it("has no file that Claude's directory would hold for review", () => {
  const large = files.filter(
    f => !f.endsWith(".png") && statSync(join(plugin, f)).size >= 256 * 1024,
  )
  expect(large).toEqual([])
  expect(files.length).toBeLessThanOrEqual(512)
})

it("names every skill in its README", () => {
  const readme = readFileSync(join(plugin, "README.md"), "utf8")
  const skills = globSync("skills/*/SKILL.md", { cwd: plugin }).map(
    f => f.split(/[\\/]/)[1],
  )
  expect(skills.length).toBeGreaterThan(0)
  expect(skills.filter(s => !readme.includes(`\`${s}\``))).toEqual([])
  expect(existsSync(join(plugin, "LICENSE"))).toBe(true)
})
