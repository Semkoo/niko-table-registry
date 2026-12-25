#!/usr/bin/env node
/**
 * Writes public/r-svelte: Niko Table for Svelte, for the shadcn-svelte CLI.
 *
 * registry.svelte.json says which files each item owns. Everything else comes
 * from the files: a package, a shadcn-svelte component or another item's file
 * that they import becomes a dependency. `needs` is for an item that only brings
 * other items. Deterministic: a second run writes the
 * same bytes.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join, posix, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const TREE = "src/registry/svelte/niko-table"
const LIVE = "https://niko-table.com/r-svelte"
/** Packages that need a version, and `svelte`, which every app has. */
const VERSIONS = {
  "@dnd-kit/abstract": "@dnd-kit/abstract@^0.5",
  "@dnd-kit/dom": "@dnd-kit/dom@^0.5",
  "@dnd-kit/svelte": "@dnd-kit/svelte@^0.5",
  "@tanstack/svelte-table": "@tanstack/svelte-table@^9",
  svelte: null,
}
/**
 * The CLI puts the app's own aliases in place of these, so an app that says
 * `$lib` or `@` works too. The longest first: `#lib/` is in all of them.
 */
const PLACEHOLDERS = [
  ["#lib/components/ui/", "$UI$/"],
  ["#lib/components/", "$COMPONENTS$/"],
  ["#lib/hooks/", "$HOOKS$/"],
  ["#lib/utils.js", "$UTILS$.js"],
  ["#lib/", "$LIB$/"],
]

/** Everything a source imports, type-only imports too. */
const importsOf = source => [
  ...new Set(
    [
      ...source.matchAll(
        /^\s*(?:import |(?:import|export|\})[^"\n]*? from )"([^"]+)"/gm,
      ),
    ].map(match => match[1]),
  ),
]

const withPlaceholders = source =>
  source.replace(
    /^(\s*(?:import |(?:import|export|\})[^"\n]*? from )")(#lib\/[^"]+)"/gm,
    (_, start, path) => {
      const [from, to] = PLACEHOLDERS.find(([from]) => path.startsWith(from))
      return `${start}${to}${path.slice(from.length)}"`
    },
  )

const readIndex = () =>
  JSON.parse(readFileSync(join(repo, "registry.svelte.json"), "utf8"))

/**
 * Every item with its content and dependencies.
 *
 * @returns {{
 *   name: string
 *   dependencies: string[]
 *   registryDependencies: string[]
 *   files: { target: string, type: string, content: string }[]
 * }[]}
 */
export function buildItems() {
  const { items } = readIndex()
  const ownerOf = new Map(
    items.flatMap(item => (item.files ?? []).map(file => [file, item.name])),
  )

  return items.map(({ name, title, description, files = [], needs = [] }) => {
    const packages = new Set()
    const components = new Set()
    const others = new Set(needs.map(other => `${LIVE}/${other}.json`))
    const built = files.map(file => {
      const source = readFileSync(join(repo, TREE, file), "utf8")
      for (const path of importsOf(source)) {
        if (path.startsWith("#lib/components/ui/")) {
          components.add(path.split("/")[3])
        } else if (path.startsWith(".")) {
          const target = posix.join(posix.dirname(file), path)
          const owner = [target, target.replace(/\.js$/, ".ts")]
            .map(candidate => ownerOf.get(candidate))
            .find(Boolean)
          if (!owner)
            throw new Error(`${file} imports ${path}, which no item ships`)
          if (owner !== name) others.add(`${LIVE}/${owner}.json`)
        } else if (path !== "#lib/utils.js") {
          const pkg = path
            .split("/")
            .slice(0, path.startsWith("@") ? 2 : 1)
            .join("/")
          const wanted = pkg in VERSIONS ? VERSIONS[pkg] : pkg
          if (wanted) packages.add(wanted)
        }
      }
      return {
        content: withPlaceholders(source),
        type: "registry:component",
        // From the app's components folder.
        target: `niko-table/${file}`,
      }
    })
    return {
      $schema: "https://shadcn-svelte.com/schema/registry-item.json",
      name,
      type: "registry:block",
      title,
      description,
      dependencies: [...packages].sort(),
      registryDependencies: [...others].sort().concat([...components].sort()),
      files: built,
    }
  })
}

function main() {
  const index = readIndex()
  const items = buildItems()
  const out = join(repo, "public", "r-svelte")
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
  const write = (name, json) =>
    writeFileSync(
      join(out, `${name}.json`),
      JSON.stringify(json, null, 2) + "\n",
    )
  for (const item of items) write(item.name, item)
  write("registry", {
    $schema: "https://shadcn-svelte.com/schema/registry.json",
    name: index.name,
    homepage: index.homepage,
    items: items.map(item => ({
      ...item,
      $schema: undefined,
      files: item.files.map(file => ({ ...file, content: undefined })),
    })),
  })
  console.log(`✔ Built ${items.length} Svelte items in public/r-svelte.`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
