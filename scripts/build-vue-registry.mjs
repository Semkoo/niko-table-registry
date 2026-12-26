#!/usr/bin/env node
/**
 * Writes public/r-vue: Niko Table for Vue, for the shadcn-vue CLI.
 *
 * registry.vue.json says which files each item owns. Everything else comes
 * from the files: a package, a shadcn-vue component or another item's file
 * that they import becomes a dependency. A block's files are listed as
 * `blocks/<name>/…`; its colours are those of React's block. `needs` is for an
 * item that owns no file: a React item name whose Vue pieces come with other
 * items. Deterministic: a second run writes the same bytes.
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
const TREE = "src/registry/vue"
const PIECES = "@/components/niko-table/"
const LIVE = "https://niko-table.com/r-vue"
/** Packages that need a version, and `vue`, which every app has. */
const VERSIONS = {
  "@dnd-kit/abstract": "@dnd-kit/abstract@^0.5",
  "@dnd-kit/dom": "@dnd-kit/dom@^0.5",
  "@dnd-kit/vue": "@dnd-kit/vue@^0.5",
  "@tanstack/vue-table": "@tanstack/vue-table@^9",
  vue: null,
}

/** Everything a source imports, type-only imports too. */
const importsOf = source => [
  ...new Set(
    [
      ...source.matchAll(
        /^(?:import |(?:import|export|\})[^"\n]*? from )"([^"]+)"/gm,
      ),
    ].map(match => match[1]),
  ),
]

const isBlockFile = file => file.startsWith("blocks/")
/** Where a listed file is in the tree. */
const inTree = file => (isBlockFile(file) ? file : `niko-table/${file}`)

/** React's items, for what the two versions of a block share. */
const reactItems = () =>
  JSON.parse(readFileSync(join(repo, "registry.json"), "utf8")).items

/**
 * Every item with its content and dependencies.
 *
 * @returns {{
 *   name: string
 *   dependencies: string[]
 *   registryDependencies: string[]
 *   cssVars?: object
 *   files: { path: string, type: string, content: string }[]
 * }[]}
 */
export function buildItems() {
  const { items } = JSON.parse(
    readFileSync(join(repo, "registry.vue.json"), "utf8"),
  )
  const ownerOf = new Map(
    items.flatMap(item => (item.files ?? []).map(file => [file, item.name])),
  )

  return items.map(({ name, title, description, files = [], needs = [] }) => {
    const packages = new Set()
    const components = new Set()
    const others = new Set(needs.map(other => `${LIVE}/${other}.json`))
    const isBlock = files.some(isBlockFile)
    const built = files.map(file => {
      const source = readFileSync(join(repo, TREE, inTree(file)), "utf8")
      // Relative, because the CLI rewrites `@/`: to it, the last `components/`
      // of `@/components/niko-table/components/…` is the app's own folder.
      const content = isBlock
        ? source.replaceAll(
            `"${PIECES}`,
            // Up from the block's folder, and from a folder in it.
            `"${"../".repeat(inTree(file).split("/").length - 2)}niko-table/`,
          )
        : source
      for (const path of importsOf(source)) {
        if (path.startsWith("@/components/ui/")) {
          components.add(path.split("/")[3])
        } else if (path.startsWith(".") || path.startsWith(PIECES)) {
          const target = path.startsWith(PIECES)
            ? path.slice(PIECES.length)
            : posix.join(posix.dirname(file), path)
          const owner = [target, `${target}.ts`]
            .map(candidate => ownerOf.get(candidate))
            .find(Boolean)
          if (!owner)
            throw new Error(`${file} imports ${path}, which no item ships`)
          if (owner !== name) others.add(`${LIVE}/${owner}.json`)
        } else if (path !== "@/lib/utils") {
          const pkg = path
            .split("/")
            .slice(0, path.startsWith("@") ? 2 : 1)
            .join("/")
          const wanted = pkg in VERSIONS ? VERSIONS[pkg] : pkg
          if (wanted) packages.add(wanted)
        }
      }
      return {
        // No `target`: the CLI would read one from the project root, which is
        // wrong for Nuxt 4 (`app/`) and Laravel. Without it, it puts the part
        // after `components/` in the app's own components folder. That works
        // while no folder here is named like another shadcn-vue alias
        // (`composables`).
        path: `components/${inTree(file).replace(/^blocks\//, "")}`,
        type: "registry:component",
        content,
      }
    })
    return {
      $schema: "https://shadcn-vue.com/schema/registry-item.json",
      name,
      type: "registry:block",
      title,
      description,
      dependencies: [...packages].sort(),
      registryDependencies: [...others].sort().concat([...components].sort()),
      ...(isBlock && {
        cssVars: reactItems().find(item => item.name === name)?.cssVars,
      }),
      files: built,
    }
  })
}

function main() {
  const index = JSON.parse(
    readFileSync(join(repo, "registry.vue.json"), "utf8"),
  )
  const items = buildItems()
  const out = join(repo, "public", "r-vue")
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
  const write = (name, json) =>
    writeFileSync(
      join(out, `${name}.json`),
      JSON.stringify(json, null, 2) + "\n",
    )
  for (const item of items) write(item.name, item)
  write("registry", {
    $schema: "https://shadcn-vue.com/schema/registry.json",
    name: index.name,
    homepage: index.homepage,
    items: items.map(item => ({
      ...item,
      $schema: undefined,
      files: item.files.map(file => ({ ...file, content: undefined })),
    })),
  })
  console.log(`✔ Built ${items.length} Vue items in public/r-vue.`)
}

// Node gives this file's real path, also when it is started through a link.
if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === realpathSync(process.argv[1])
)
  main()
