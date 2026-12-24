/**
 * Writes claude-plugin/skills: a copy of every skill in .agents/skills that is
 * only text. Claude's plugin directory accepts code files only from Verified
 * organizations, and no symbolic links, so niko-table-artifacts stays out.
 */
import {
  globSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(import.meta.dirname, "..")
const LEFT_OUT = "niko-table-artifacts"
const ARTIFACTS =
  "A table or grid in an artifact or a single-file HTML page needs a skill this plugin does not have: https://niko-table.com/getting-started/skills"

/** What a skill says about the one left out, and about installing skills. */
const CHANGES = {
  "niko-data-table": [
    [
      /An artifact or a single-file HTML page: start with `niko-table-artifacts`\./,
      ARTIFACTS,
    ],
  ],
  "niko-table-best-practices": [
    [/, niko-table-artifacts or/, " or"],
    [/- \*\*`niko-table-artifacts`\*\*: .*/, `- ${ARTIFACTS}`],
    [/Two skills were renamed:[^]*?```bash[^]*?```\n\n/, ""],
  ],
}

/** { "<skill>/SKILL.md": text } */
export function buildClaudePluginSkills() {
  const from = join(root, ".agents/skills")
  return Object.fromEntries(
    globSync("*/SKILL.md", { cwd: from })
      .map(path => dirname(path))
      .filter(name => name !== LEFT_OUT)
      .sort()
      .map(name => {
        let text = readFileSync(join(from, name, "SKILL.md"), "utf8")
        for (const [find, replacement] of CHANGES[name] ?? []) {
          if (!find.test(text))
            throw new Error(`${name}/SKILL.md no longer has ${find}`)
          text = text.replace(find, replacement)
        }
        return [`${name}/SKILL.md`, text]
      }),
  )
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = join(root, "claude-plugin/skills")
  const files = Object.entries(buildClaudePluginSkills())
  rmSync(out, { recursive: true, force: true })
  for (const [path, text] of files) {
    mkdirSync(dirname(join(out, path)), { recursive: true })
    writeFileSync(join(out, path), text)
  }
  console.log(`Wrote ${files.length} skills to ${out}`)
}
