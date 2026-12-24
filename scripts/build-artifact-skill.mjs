/**
 * Writes .agents/skills/niko-table-artifacts/assets/components/<n>.json: Niko
 * Table, the shadcn (Base UI) components it uses and a package.json, as
 * { path: content } maps that the skill's init script unpacks.
 *
 * The skill ships the source because an AI sandbox (claude.ai's default, for
 * one) reaches npm but neither niko-table.com nor ui.shadcn.com.
 */
import {
  globSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(import.meta.dirname, "..")
const OUT = join(root, ".agents/skills/niko-table-artifacts/assets/components")
/** Tools that check skills skip or refuse large files (256 KiB is a common limit). */
const MAX_BYTES = 200 * 1024
const read = path => readFileSync(join(root, path), "utf8")

/** Not imported by the components, but needed to build the page. */
const RUNTIME = ["react", "react-dom", "tailwindcss", "tw-animate-css"]
const DEV = [
  "@tailwindcss/vite",
  "@types/node",
  "@types/react",
  "@types/react-dom",
  "@vitejs/plugin-react",
  "typescript",
  "vite",
]

/** Docs examples the skill points to, since the docs site may be blocked too. */
const EXAMPLES = [
  "advanced",
  "aside",
  "column-dnd",
  "column-pinning",
  "column-resize",
  "faceted",
  "grid-basic",
  "grid-cell-types",
  "grouping",
  "row-context-menu",
  "row-dnd",
  "row-expansion",
  "row-selection",
  "tree-table",
  "virtualization-table",
]

/** The text of each file in assets/components, in order. */
export function buildArtifactComponents() {
  const files = {}
  const add = (from, to) =>
    globSync("**/*.{ts,tsx}", { cwd: join(root, from) })
      // The AI filter prompt needs a model, which an artifact cannot reach.
      .filter(f => !f.includes("filter-prompt"))
      .sort()
      .forEach(f => (files[`${to}/${f}`] = read(`${from}/${f}`)))
  add("src/registry/bases/base/niko-table", "src/components/niko-table")
  add("src/components/ui", "src/components/ui")
  for (const f of [
    "lib/utils.ts",
    "lib/compose-refs.ts",
    "hooks/use-mobile.ts",
  ])
    files[`src/${f}`] = read(`src/${f}`)

  for (const name of EXAMPLES)
    files[`examples/${name}.tsx`] = read(
      `src/registry/bases/base/examples/niko-table/${name}.tsx`,
    )

  const pkg = JSON.parse(read("package.json"))
  const versions = { ...pkg.devDependencies, ...pkg.dependencies }
  const pick = names =>
    Object.fromEntries(
      [...new Set(names)].sort().map(name => {
        if (!versions[name]) throw new Error(`${name} is not in package.json`)
        return [name, versions[name]]
      }),
    )
  // "@scope/name/sub" and "name/sub" are both the package "name".
  const imported = Object.values(files)
    .flatMap(code => [
      ...code.matchAll(/^(?:import|export|\}).*? from "([^"]+)"/gm),
    ])
    .map(m => m[1])
    .filter(name => !name.startsWith(".") && !name.startsWith("@/"))
    .map(name => name.split("/", name.startsWith("@") ? 2 : 1).join("/"))

  // shadcn's shared CSS, without its CLI package as a dependency.
  files["src/shadcn.css"] = read("node_modules/shadcn/dist/tailwind.css")
  files["package.json"] =
    JSON.stringify(
      {
        name: "artifact",
        private: true,
        type: "module",
        scripts: {
          dev: "vite",
          build: "tsc --noEmit && vite build",
        },
        dependencies: pick([...RUNTIME, ...imported]),
        devDependencies: {
          ...pick(DEV),
          "vite-plugin-singlefile": "^2.3.4",
        },
      },
      null,
      2,
    ) + "\n"

  const parts = [{}]
  let bytes = 0
  for (const [path, content] of Object.entries(files)) {
    const size = Buffer.byteLength(JSON.stringify({ [path]: content }))
    if (bytes + size > MAX_BYTES) {
      parts.push({})
      bytes = 0
    }
    parts.at(-1)[path] = content
    bytes += size
  }
  return parts.map(part => JSON.stringify(part, null, 1) + "\n")
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const parts = buildArtifactComponents()
  rmSync(OUT, { recursive: true, force: true })
  mkdirSync(OUT, { recursive: true })
  parts.forEach((part, i) => writeFileSync(join(OUT, `${i + 1}.json`), part))
  console.log(`Wrote ${parts.length} files to ${OUT}`)
}
