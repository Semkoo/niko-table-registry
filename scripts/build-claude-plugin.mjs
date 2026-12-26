/**
 * Writes claude-plugin/skills: a copy of every skill in .agents/skills that is
 * only text. Claude's plugin directory accepts code files only from Verified
 * organizations, and no symbolic links, so niko-table-artifacts stays out.
 * niko-table-vue and niko-table-svelte do too: the plugin is for React, and so
 * are its references.
 *
 * It also refuses a plugin that has Claude download code or follow web pages.
 * So in these copies the user runs the install commands, and the examples and
 * guides a skill links to are Markdown files next to it, in references/.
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
const LEFT_OUT = ["niko-table-artifacts", "niko-table-vue", "niko-table-svelte"]
const REACT_ONLY =
  "**This plugin is for React only.** In a Vue, Nuxt, Svelte or SvelteKit project, do not use its skills: say that there is another skill. The one for Vue, for the user: https://niko-table.com/vue/getting-started/skills. The one for Svelte, for the user: https://niko-table.com/svelte/getting-started/skills."
const ARTIFACTS =
  "This plugin does not cover tables in artifacts or single-file HTML pages. If the user wants one, tell them so."

const USER_RUNS = `**The user runs the install commands, not you.** Installing downloads code into their project, so that step is theirs. Give them the command, say in one line what it does, and wait until they say it is done. This also holds for commands in the other Niko Table skills.`

const ASK_THEM = "Ask the user to run"

const TABLE_COMPONENT = `
   \`\`\`tsx
   function TableComponent({ className, ...props }: React.ComponentProps<"table">) {
     return (
       <table
         data-slot="table"
         className={cn("w-full caption-bottom text-sm", className)}
         {...props}
       />
     )
   }
   \`\`\``

/** What a copy says instead: the left-out skill, installs, and web pages. */
const CHANGES = {
  "niko-data-grid": [
    [
      /Install (`@niko-table\/data-table @niko-table\/data-table-grid`), plus (.*) to save edits\./,
      `${USER_RUNS}\n\n${ASK_THEM} \`npx shadcn@latest add @niko-table/data-table @niko-table/data-table-grid\`, plus $2 to save edits. The registry has to be in \`components.json\` first: see "Installation" in \`niko-data-table\`.`,
    ],
  ],
  "niko-data-table": [
    [
      /Copy more from https:\/\/niko-table\.com\/examples\./,
      "The full examples are in `references/`.",
    ],
    [
      /An artifact or a single-file HTML page: start with `niko-table-artifacts`\./,
      ARTIFACTS,
    ],
    [/(## Installation\n)/, `$1\n${USER_RUNS}\n`],
    [
      /3\. Install the table: `(.*?)`\. It asks before it overwrites a file\. (.*?), so ask the user first\. If they say no, or they edited theirs, keep it and add the `TableComponent` export to it: \S+ Without it the table does not build\./,
      `3. ${ASK_THEM} \`$1\`. It asks before it overwrites a file. $2: tell them, so they can choose. If they keep their own, add this to it, and to its exports. Without it the table does not build.${TABLE_COMPONENT}`,
    ],
    [
      /4\. Add only the pieces you use, (.*?)\. All names: \S+/,
      "4. Put only the pieces you use in that command, $1. All names: `references/components.md`",
    ],
    [
      /is not supported\. Fix: \S+/,
      'is not supported. Fix: set `"style": "new-york"` in `components.json`, then ask the user to run `npx shadcn@latest add button select dropdown-menu --overwrite`. It replaces those three files.',
    ],
    [
      /3\. Preview, with every (.*?): (`.*?`)\. It writes nothing\. Show the user the files marked `overwrite`, and ask if you may go on\./,
      `3. ${ASK_THEM} a preview, with every $1: $2. It writes nothing. Go through the files marked \`overwrite\` with them.`,
    ],
    [
      /4\. After their yes, run the same command/,
      "4. If they want to go on, ask them to run the same command",
    ],
    [
      /7\. Check the changelog for renames, then type-check/,
      "7. Type-check to find what was renamed (`references/upgrading.md` has the v9 names)",
    ],
    [
      /The examples on niko-table\.com show code for each base\./,
      "The examples in `references/` are for Base UI: change the props with this table.",
    ],
    [
      /a fix or feature from https:\/\/niko-table\.com\/changelog is missing/,
      "the user misses a new fix or feature",
    ],
    [/More renames: \S+/, "More renames: `references/upgrading.md`"],
    [
      /(Never put an API key in the browser\.) \S+/,
      "$1 Its guide, for the user: https://niko-table.com/examples/filter-prompt-table",
    ],
    [
      /All keys: \S+/,
      "All keys: `DataTableConfig` in the project's `components/niko-table/core/data-table-root.tsx`",
    ],
    [
      /Install (`@niko-table\/data-table-virtualized`)\./,
      `It is a separate install: $1.`,
    ],
    [/which group: \S+/, "which group: `references/trimming.md`"],
  ],
  "niko-table-best-practices": [
    [
      /niko-table-artifacts, tanstack-table-to-niko-table,\s+niko-table-vue in [^.]*?SvelteKit\s+project/,
      "or tanstack-table-to-niko-table",
    ],
    [/\*\*In a Vue or Nuxt project, use only .*/, REACT_ONLY],
    [/- \*\*`niko-table-artifacts`\*\*: .*/, `- ${ARTIFACTS}`],
    [/Two skills were renamed:[^]*?```bash[^]*?```\n\n/, ""],
    [
      /Docs: https:\/\/niko-table\.com/,
      `Docs, for the user: https://niko-table.com\n\n${USER_RUNS}`,
    ],
  ],
  "niko-table-server-nuqs": [
    [
      /use the guide's `startOfDay\(time, timeZone\)`: \S+/,
      "use `startOfDay(time, timeZone)` from `references/drizzle-orm.md`",
    ],
    [
      /(Table structure, install and imports are in the `niko-data-table` skill\.)/,
      `$1\n\n${USER_RUNS}`,
    ],
    [
      /Install `nuqs` and wrap/,
      "Ask the user to install `nuqs` with their package manager, then wrap",
    ],
  ],
  "tanstack-table-to-niko-table": [
    [/(## 2\. Install\n)/, `$1\n${USER_RUNS}\n`],
    [
      /Install the pieces this table needs\. .*\n/,
      `${ASK_THEM} this, with the pieces this table needs. The CLI asks before it overwrites a shadcn file. If they answer "no" each time, their files stay as they are:\n`,
    ],
    [/yes n \| npx/, "npx"],
    [
      /- \*\*Add only that export by hand:\*\* \S+ Nothing else changes\. (Use this one .*?) \((`npx .*?`) shows it\)\./,
      `- **Add only that export by hand.** Nothing else changes. $1 ($2, run by them, shows it). Add it to the file's exports too:${TABLE_COMPONENT}`,
    ],
    [/only after their yes: (`npx .*?`)\./, "if they choose it: they run $1."],
    [
      /"Hide":\*\* install (`\S+`) and add/,
      '"Hide":** it is a separate install, $1. Then add',
    ],
  ],
}

const read = path => readFileSync(join(root, path), "utf8")
const example = name =>
  read(`src/registry/bases/base/examples/niko-table/${name}.tsx`)
const page = path => read(`src/content/docs/${path}.mdx`)

/** The part of a docs page from one line up to another, for a plain file. */
function pagePart(path, from, to) {
  const text = page(path)
  const start = text.indexOf(`\n${from}\n`)
  const end = text.indexOf(`\n${to}\n`, start)
  if (start < 0 || end < 0)
    throw new Error(`${path}.mdx no longer has "${from}" and then "${to}"`)
  return text
    .slice(start, end)
    .replace(/^```(\w+).*?(?: title="(.*?)")?$/gm, (_, language, title) =>
      title ? `File \`${title}\`:\n\n\`\`\`${language}` : `\`\`\`${language}`,
    )
    .replace(/\[([^\]\n]+)\]\(\/[^)\s]*\)/g, "$1")
    .trim()
}

/** What a skill's `references/<name>.md` holds when it is not an example. */
const GUIDES = {
  components: () =>
    "# What can be installed\n\nThe name goes in the install command as `@niko-table/<name>`.\n\n" +
    JSON.parse(read("registry.json"))
      .items.map(item => `- \`${item.name}\`: ${item.description}`)
      .join("\n"),
  "drizzle-orm": () =>
    `# Drizzle ORM: the server code\n\n${pagePart("examples/drizzle-orm", "## 1. Schema", "## Next")}`,
  trimming: () =>
    `# Which piece needs which feature group\n\n${pagePart("niko-table/overview/lib", "#### Trimming it down", "#### Adding your own filter function")}`,
  upgrading: () =>
    `# Names that changed in TanStack Table v9\n\n${pagePart("niko-table/introduction", "### Upgrading an existing install", "## Anatomy")}`,
}

/** Packages the Niko Table install does not bring. */
const WITH_THE_TABLE = /^(react|lucide-react|@tanstack\/react-table)$/

function exampleGuide(slug) {
  const demo = page(`examples/${slug}`).match(/demo="niko-table\/(.+?)"/)[1]
  const code = example(demo).trim()
  const packages = new Set(
    [...code.matchAll(/^(?:import .*|\}) from "((?:@[\w-]+\/)?[\w-]+)/gm)]
      .map(m => m[1])
      .filter(name => !WITH_THE_TABLE.test(name)),
  )
  const install = packages.size
    ? `It also needs \`npm install ${[...packages].join(" ")}\`. The user runs that, with their own package manager.\n\n`
    : ""
  // Four backticks: an example's comments can hold a code block of their own.
  return `# Example: ${slug}\n\nWritten for Base UI. On another base, keep the structure and use that base's props.\n\n${install}\`\`\`\`tsx\n${code}\n\`\`\`\``
}

/** { "<skill>/SKILL.md": text, "<skill>/references/<name>.md": text } */
export function buildClaudePluginSkills() {
  const from = join(root, ".agents/skills")
  return Object.fromEntries(
    globSync("*/SKILL.md", { cwd: from })
      .map(path => dirname(path))
      .filter(name => !LEFT_OUT.includes(name))
      .sort()
      .flatMap(name => {
        let text = readFileSync(join(from, name, "SKILL.md"), "utf8")
        for (const [find, replacement] of CHANGES[name] ?? []) {
          if (!find.test(text))
            throw new Error(`${name}/SKILL.md no longer has ${find}`)
          text = text.replace(find, replacement)
        }
        text = text.replace(
          /(?<!for the user: )https:\/\/niko-table\.com\/examples\/([\w-]+)/g,
          "`references/$1.md`",
        )
        const references = new Set(
          [...text.matchAll(/`references\/([\w-]+)\.md`/g)].map(m => m[1]),
        )
        return [
          [`${name}/SKILL.md`, text],
          ...[...references].map(reference => [
            `${name}/references/${reference}.md`,
            `${GUIDES[reference]?.() ?? exampleGuide(reference)}\n`,
          ]),
        ]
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
  console.log(`Wrote ${files.length} files to ${out}`)
}
