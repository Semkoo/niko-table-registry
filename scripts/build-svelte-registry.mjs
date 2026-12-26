#!/usr/bin/env node
/**
 * Writes public/r-svelte: Niko Table for Svelte, for the shadcn-svelte CLI.
 *
 * registry.svelte.json says which files each item owns. Everything else comes
 * from the files: a package, a shadcn-svelte component or another item's file
 * that they import becomes a dependency. A block's files are listed as
 * `blocks/<name>/…`; its colours are those of React's block. `needs` is for an
 * item that only brings other items. Deterministic: a second run writes the same
 * bytes.
 */
import {
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { dirname, join, posix, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const TREE = "src/registry/svelte"
const LIVE = "https://niko-table.com/r-svelte"
/** Packages that need a version: the one tested here, or a later one. */
const WITH_VERSION = /^@(tanstack|dnd-kit)\//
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

const isBlockFile = file => file.startsWith("blocks/")
/** Where a file of registry.svelte.json is in the tree. */
const inTree = file => (isBlockFile(file) ? file : `niko-table/${file}`)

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

const readJson = file => JSON.parse(readFileSync(join(repo, file), "utf8"))
const readIndex = () => readJson("registry.svelte.json")

const { dependencies, devDependencies } = readJson("package.json")
/** How the CLI asks for a package. */
function withVersion(pkg) {
  if (!WITH_VERSION.test(pkg)) return pkg
  const range = dependencies[pkg] ?? devDependencies[pkg]
  if (!range) throw new Error(`package.json has no version of ${pkg}`)
  return `${pkg}@${range}`
}

/**
 * Every item with its content and dependencies.
 *
 * @returns {{
 *   name: string
 *   dependencies: string[]
 *   registryDependencies: string[]
 *   files: { target: string, type: string, content: string }[]
 *   cssVars?: object
 * }[]}
 */
export function buildItems() {
  const { items } = readIndex()
  const ownerOf = new Map(
    items.flatMap(item =>
      (item.files ?? []).map(file => [inTree(file), item.name]),
    ),
  )
  const reactItems = readJson("registry.json").items

  return items.map(({ name, title, description, files = [], needs = [] }) => {
    const packages = new Set()
    const components = new Set()
    const others = new Set(needs.map(other => `${LIVE}/${other}.json`))
    const built = files.map(file => {
      const source = readFileSync(join(repo, TREE, inTree(file)), "utf8")
      for (const path of importsOf(source)) {
        if (path.startsWith("#lib/components/ui/")) {
          components.add(path.split("/")[3])
        } else if (/^(\.|#lib\/components\/)/.test(path)) {
          const target = path.startsWith(".")
            ? posix.join(posix.dirname(inTree(file)), path)
            : path.slice("#lib/components/".length)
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
          // Every app has Svelte.
          if (pkg !== "svelte") packages.add(withVersion(pkg))
        }
      }
      return {
        content: withPlaceholders(source),
        type: "registry:component",
        // From the app's components folder.
        target: inTree(file).replace(/^blocks\//, ""),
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
      ...(files.some(isBlockFile) && {
        cssVars: reactItems.find(item => item.name === name)?.cssVars,
      }),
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

// Node gives this file's real path, also when it is started through a link.
if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === realpathSync(process.argv[1])
)
  main()
