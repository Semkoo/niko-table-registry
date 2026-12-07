/**
 * Guards the rule that Niko Table's source is plain Base UI shadcn code:
 *
 * - shadcn components come from `@/components/ui/<name>`, never from an
 *   adapters folder (only the React Aria and UI SDK builds point some
 *   imports at their own adapters, scripts/rewrite-for-base.mjs);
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

const FILES = [
  ...sourceFiles(join(REPO, "src/components/niko-table")),
  ...sourceFiles(join(REPO, "src/registry/new-york")),
  ...sourceFiles(join(REPO, "scripts/fixtures/smoke")),
].map(path => ({
  path: path.slice(REPO.length + 1),
  text: readFileSync(path, "utf8"),
}))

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

  it("ships no adapter and never the panel markers", () => {
    const paths = registry.items.flatMap(item => item.files.map(f => f.path))
    expect(paths.filter(p => /\/adapters\/|lib\/panels\.tsx$/.test(p))).toEqual(
      [],
    )
  })

  it("names every command input and hides every item's built-in check", () => {
    expect(
      FILES.flatMap(({ path, text }) => commandOffenders(path, text)),
    ).toEqual([])
  })
})
