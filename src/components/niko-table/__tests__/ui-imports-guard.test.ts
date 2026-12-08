/**
 * Guards the rule that Niko Table's source is plain Base UI shadcn code:
 *
 * - shadcn components come from `@/components/ui/<name>`, never from an
 *   adapters folder (only the UI SDK build points some imports at its own
 *   adapters, scripts/rewrite-for-base.mjs);
 * - each base's own tree (src/registry/bases/<base>) mirrors that source file
 *   for file and imports only shadcn ui, `@/lib/utils` and itself (UI SDK
 *   also its own adapters, for now; React Aria none); Radix triggers take
 *   `asChild`;
 * - what the old adapters added is written at the call site: every
 *   `CommandInput` has an `aria-label` (cmdk's input has no name of its own)
 *   and every `CommandItem` ends with an empty `command-shortcut` slot, which
 *   hides the check newer shadcn items append (Niko Table draws its own).
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"
import ts from "typescript"
import { describe, expect, it } from "vitest"
import registry from "../../../../registry.json"

const REPO = join(__dirname, "../../../..")
const SHORTCUT = `<span data-slot="command-shortcut" hidden />`

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(entry => {
    const full = join(dir, entry)
    if (statSync(full).isDirectory())
      return entry === "__tests__" ? [] : sourceFiles(full)
    return /\.tsx?$/.test(entry) ? [full] : []
  })
}

const read = (paths: string[]) =>
  paths.map(path => ({
    path: path.slice(REPO.length + 1),
    text: readFileSync(path, "utf8"),
  }))

const FILES = read([
  ...sourceFiles(join(REPO, "src/components/niko-table")),
  ...sourceFiles(join(REPO, "src/registry/new-york")),
  ...sourceFiles(join(REPO, "scripts/fixtures/smoke")),
])
const BASES = readdirSync(join(REPO, "src/registry/bases"))
const TREES = Object.fromEntries(
  BASES.map(base => [
    base,
    read(sourceFiles(join(REPO, "src/registry/bases", base))),
  ]),
)
const RADIX = TREES.radix!

/** Base UI's file list as a base tree lays it out. */
const MIRRORED = [
  ["src/components/niko-table/", "niko-table/"],
  ["src/registry/new-york/", ""],
]
  .flatMap(([from, to]) =>
    sourceFiles(join(REPO, from)).map(
      path => to + path.slice(REPO.length + 1 + from.length),
    ),
  )
  .sort()

/** Radix triggers take `asChild`; `render` is the Base UI spelling. */
const TRIGGERS = new Set([
  "PopoverTrigger",
  "TooltipTrigger",
  "DropdownMenuTrigger",
  "ContextMenuTrigger",
  "DialogTrigger",
  "DialogClose",
  "SheetClose",
])

/** `file:line` of each trigger given a `render` prop. */
function renderOffenders(path: string, text: string): string[] {
  const sf = ts.createSourceFile(
    path,
    text,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const out: string[] = []
  const visit = (node: ts.Node) => {
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      TRIGGERS.has(node.tagName.getText(sf)) &&
      node.attributes.properties.some(
        p => ts.isJsxAttribute(p) && p.name.getText(sf) === "render",
      )
    )
      out.push(
        `${path}:${sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1}`,
      )
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return out
}

/** `file:line` of each `CommandInput` / `CommandItem` missing its addition. */
function commandOffenders(path: string, text: string): string[] {
  const sf = ts.createSourceFile(
    path,
    text,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const out: string[] = []
  const at = (node: ts.Node, why: string) =>
    out.push(
      `${path}:${sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1} ${why}`,
    )
  const visit = (node: ts.Node) => {
    const open = ts.isJsxElement(node)
      ? node.openingElement
      : ts.isJsxSelfClosingElement(node)
        ? node
        : undefined
    const tag = open?.tagName.getText(sf)
    if (open && tag === "CommandInput") {
      const named = open.attributes.properties.some(
        p => ts.isJsxAttribute(p) && p.name.getText(sf) === "aria-label",
      )
      if (!named) at(node, "CommandInput without aria-label")
    }
    if (open && tag === "CommandItem") {
      const last = ts.isJsxElement(node)
        ? node.children
            .filter(c => !(ts.isJsxText(c) && c.containsOnlyTriviaWhiteSpaces))
            .at(-1)
        : undefined
      if (last?.getText(sf) !== SHORTCUT)
        at(node, "CommandItem not ending with the command-shortcut slot")
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return out
}

describe("niko-table source imports", () => {
  it("has no adapters folder", () => {
    expect(existsSync(join(REPO, "src/components/niko-table/adapters"))).toBe(
      false,
    )
  })

  it("never imports an adapters path", () => {
    expect(
      FILES.filter(f => f.text.includes("niko-table/adapters")).map(
        f => f.path,
      ),
    ).toEqual([])
  })

  it("ships no adapter and no panels file", () => {
    const paths = registry.items.flatMap(item => item.files.map(f => f.path))
    expect(paths.filter(p => /\/adapters\/|lib\/panels\.tsx$/.test(p))).toEqual(
      [],
    )
  })

  it("names every command input and hides every item's built-in check", () => {
    expect(
      [...FILES, ...Object.values(TREES).flat()].flatMap(({ path, text }) =>
        commandOffenders(path, text),
      ),
    ).toEqual([])
  })
})

describe("base trees", () => {
  it.each(BASES)("%s has every Base UI source file and no other", base => {
    const root = join(REPO, "src/registry/bases", base)
    expect(
      sourceFiles(root)
        .map(path => path.slice(root.length + 1))
        .sort(),
    ).toEqual(MIRRORED)
  })

  // UI SDK files may still import its adapters, until each is written for
  // UI SDK by hand. Radix and React Aria files are, and import none.
  it.each(BASES)(
    "%s imports only shadcn ui, @/lib/utils, its own tree and its adapters",
    base => {
      const allowed =
        /^@\/(components\/ui\/|lib\/utils$|components\/niko-table\/(?!adapters\/))/
      const adapter = /^@\/components\/niko-table\/adapters\/([a-z-]+)$/
      const adapters = join(REPO, `registry-${base}/niko-table/adapters`)
      expect(
        TREES[base]!.flatMap(({ path, text }) =>
          [...text.matchAll(/(?:from|import\() *"(@\/[^"]+)"/g)]
            .map(m => m[1]!)
            .filter(spec => {
              if (allowed.test(spec)) return false
              const name = adapter.exec(spec)?.[1]
              return !(
                name &&
                base === "ui-sdk" &&
                existsSync(join(adapters, `${name}.tsx`))
              )
            })
            .map(spec => `${path}: ${spec}`),
        ),
      ).toEqual([])
    },
  )

  it("radix triggers take asChild, never render", () => {
    expect(
      RADIX.flatMap(({ path, text }) => renderOffenders(path, text)),
    ).toEqual([])
    expect(RADIX.some(({ text }) => text.includes("asChild"))).toBe(true)
  })
})
