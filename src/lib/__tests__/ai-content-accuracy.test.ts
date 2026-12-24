/**
 * The assistant and the agent skills quote file paths, registry items and
 * component names. This fails when any of them names something that is not in
 * the repo, so the AI never tells a user to import or install a thing that
 * does not exist.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { buildBundle } from "../../../scripts/build-ai-bundle.mjs"

const root = join(import.meta.dirname, "../../..")
const tree = join(root, "src/registry/bases/base/niko-table")
const bundle = buildBundle() as {
  skills: { name: string; body: string }[]
  docs: { id: string; text: string }[]
  examples: { id: string; code: string; install: string }[]
}

const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  )
const source = walk(tree)
  .filter(f => /\.tsx?$/.test(f))
  .map(f => readFileSync(f, "utf8"))
  .join("\n")

// Every text the assistant can show, with where it came from.
const texts = [
  ...bundle.skills.map(s => ({ from: `skill ${s.name}`, text: s.body })),
  ...bundle.docs.map(d => ({ from: `doc ${d.id}`, text: d.text })),
  ...bundle.examples.map(e => ({
    from: `example ${e.id}`,
    text: `${e.code}\n${e.install}`,
  })),
]
const found = (re: RegExp) =>
  texts.flatMap(({ from, text }) =>
    [...text.matchAll(re)].map(m => ({ from, value: m[1] ?? m[0] })),
  )

describe("AI content matches the repo", () => {
  it("every @/components/niko-table/... path is a real file", () => {
    const missing = found(/@\/components\/niko-table\/([a-z0-9/_.-]+)/g)
      .map(m => ({
        ...m,
        value: m.value.replace(/\.$/, "").replace(/\.(tsx?|json)$/, ""),
      }))
      .filter(m => !["", "types"].includes(m.value) || m.value === "")
      .filter(
        m =>
          m.value !== "" &&
          !existsSync(join(tree, `${m.value}.ts`)) &&
          !existsSync(join(tree, `${m.value}.tsx`)) &&
          !existsSync(join(tree, m.value)),
      )
    expect(missing).toEqual([])
  })

  it("every @niko-table/<item> is a registry item", () => {
    const items = new Set(
      (
        JSON.parse(readFileSync(join(root, "registry.json"), "utf8")).items as {
          name: string
        }[]
      ).map(i => i.name),
    )
    const missing = found(/@niko-table\/([a-z0-9-]+)/g).filter(
      m => !items.has(m.value),
    )
    expect(missing).toEqual([])
  })

  it("every DataTable*/DataGrid*/Grid*/Table* component the skills and docs name is exported", () => {
    // A declared name or an `export { A, B }` entry counts (TanStack augmentations such as `TableMeta` are declared, not exported); Table* components also come from the user's own ui/table.
    const lists = [
      source,
      readFileSync(join(root, "src/components/ui/table.tsx"), "utf8"),
    ]
      .flatMap(t => [...t.matchAll(/export\s*\{([^}]*)\}/g)].map(m => m[1]))
      .join(",")
    const exported = (name: string) =>
      new RegExp(`\\b${name}\\b`).test(lists) ||
      new RegExp(`(?:function|const|class|interface|type) ${name}\\b`).test(
        source,
      )
    // Skills and docs: the assistant quotes both.
    const names = texts
      .filter(t => !t.from.startsWith("example "))
      .flatMap(t =>
        [
          ...t.text.matchAll(/`((?:DataTable|DataGrid|Grid|Table)[A-Za-z]+)`/g),
        ].map(m => ({ from: t.from, value: m[1] })),
      )
      .filter(n => !exported(n.value))
    expect(names).toEqual([])
  })

  it("hooks and config keys the skills name exist", () => {
    const keys = bundle.skills.flatMap(s =>
      [
        ...s.body.matchAll(
          /`((?:use[A-Z]\w+)|(?:enable|manual|auto|initial)[A-Z]\w+)`/g,
        ),
      ].map(m => ({ from: s.name, value: m[1] })),
    )
    // The migration skill also names TanStack's own hooks.
    const legacy = readFileSync(
      join(root, "node_modules/@tanstack/react-table/dist/legacy.d.ts"),
      "utf8",
    )
    expect(
      keys.filter(k => !source.includes(k.value) && !legacy.includes(k.value)),
    ).toEqual([])
  })
})
