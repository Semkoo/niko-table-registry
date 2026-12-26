/**
 * Every component a user nests, with each prop and callback, and every
 * function they call, is in the Svelte docs. Checked in the sections that name
 * it.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { resolve } from "node:path"
import ts from "typescript"
import { describe, expect, it } from "vitest"
import { componentIn, fileOf } from "../names"

const root = resolve(import.meta.dirname, "../..")
const docs = resolve(root, "src/content/docs/svelte")
const tree = resolve(root, "src/registry/svelte/niko-table")
const read = (path: string) => readFileSync(path, "utf8")
const list = (path: string) =>
  readdirSync(path, { recursive: true, encoding: "utf8" })

const sections = list(docs)
  .filter(file => file.endsWith(".mdx"))
  .flatMap(file => read(resolve(docs, file)).split(/^(?=## )/m))
const named = (text: string, name: string) =>
  new RegExp(`(?<![\\w-])${name}(?![\\w-])`).test(text)
const about = (name: string) =>
  sections.filter(text => named(text, name)).join("\n")

const files = list(tree).filter(file => /\.(ts|svelte)$/.test(file))
/** The script of a component, or a whole `.ts` file. */
function codeOf(file: string) {
  const source = read(resolve(tree, file))
  if (file.endsWith(".ts")) return source
  return [...source.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)]
    .map(match => match[1])
    .join("\n")
}
const parsed = new Map(
  files.map(file => [
    file,
    ts.createSourceFile(file, codeOf(file), ts.ScriptTarget.Latest, true),
  ]),
)
/** A component by its name in code, and any other file by its own. */
const nameOf = (file: string) =>
  file.endsWith(".svelte")
    ? componentIn(file)
    : file
        .split("/")
        .at(-1)!
        .replace(/\.\w+$/, "")

/** The types in the `.ts` files, by name. */
const shared = new Map<string, ts.Node>()
for (const [file, source] of parsed)
  if (file.endsWith(".ts"))
    source.forEachChild(node => {
      if (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node))
        shared.set(node.name.text, node)
    })

/** The names of the props a type has, through the types of this tree. */
function keysOf(node: ts.Node, local: Map<string, ts.Node>): string[] {
  const into = (next: ts.Node) => keysOf(next, local)
  if (ts.isInterfaceDeclaration(node))
    return [
      ...node.members.flatMap(member => member.name?.getText() ?? []),
      ...(node.heritageClauses ?? []).flatMap(({ types }) =>
        types.flatMap(({ expression }) => byName(expression.getText())),
      ),
    ]
  if (ts.isTypeAliasDeclaration(node)) return into(node.type)
  if (ts.isTypeLiteralNode(node))
    return node.members.flatMap(member => member.name?.getText() ?? [])
  if (ts.isIntersectionTypeNode(node)) return node.types.flatMap(into)
  if (ts.isTypeReferenceNode(node)) {
    const name = node.typeName.getText()
    const [first] = node.typeArguments ?? []
    if (name === "Omit" && first) return into(first)
    if (name === "ComponentProps" && first)
      return propsOf(
        [...parsed.keys()].find(file =>
          file.endsWith(
            `/${fileOf(first.getText().replace(/^typeof (\w+).*/s, "$1"))}.svelte`,
          ),
        ),
      )
    return byName(name)
  }
  return []

  function byName(name: string): string[] {
    const found = local.get(name) ?? shared.get(name)
    return found ? into(found) : []
  }
}

/** As written in a template: `pageSizeOptions`, `onPageChange`, `bind:open`. */
function propsOf(file: string | undefined): string[] {
  const source = file && parsed.get(file)
  if (!source) return []
  const local = new Map<string, ts.Node>()
  let declared: ts.VariableDeclaration | undefined
  source.forEachChild(node => {
    if (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node))
      local.set(node.name.text, node)
    if (ts.isVariableStatement(node))
      for (const each of node.declarationList.declarations)
        if (each.initializer?.getText() === "$props()") declared = each
  })
  if (!declared?.type) return []
  const bindable = ts.isObjectBindingPattern(declared.name)
    ? declared.name.elements
        .filter(({ initializer }) =>
          initializer?.getText().startsWith("$bindable"),
        )
        .map(({ name, propertyName }) => (propertyName ?? name).getText())
    : []
  return keysOf(declared.type, local).map(name =>
    bindable.includes(name) ? `bind:${name}` : name,
  )
}

// A `Table*` piece with a `DataTable*` twin is documented there.
const twins = new Set(files.map(nameOf))
const components = files.filter(
  file =>
    /\/data-table[\w-]*\.svelte$/.test(file) ||
    /^grid\/.*\.svelte$/.test(file) ||
    (/\/table-[\w-]*\.svelte$/.test(file) && !twins.has(`Data${nameOf(file)}`)),
)

/** Drawn by another piece, not nested by a user. Say by which. */
const INTERNAL: Record<string, string> = {
  DataTableBodyRow: "DataTableBody",
  DataTableColumnResizeHandle: "DataTableHeader",
  DataTableColumnResizeLine: "DataTable",
  DataTableDraggableHead: "DataTableHeader",
  DataTableDraggableRow: "DataTableBody",
  DataTableExpandedRow: "DataTableBody",
  DataTableGroupedCell: "DataTableBodyRow",
  DataTableGroupedRow: "DataTableBody",
  DataTableReady: "DataTableRoot",
  GridCellButton: "GridCellDisplay",
  GridColumnRename: "DataGridColumns",
  GridComboboxEditor: "GridComboboxCell, GridSelectCell",
  GridDateEditor: "GridDateCell",
  GridEditorTrigger: "GridComboboxEditor, GridDateEditor",
  GridTextEditor: "GridTextCell, GridNumberCell",
  TableColumnOptionsLabel: "the `*Options` pieces",
  TableDateCalendar: "the date filters",
  TableFacetedFilterContent: "DataTableFacetedFilter",
  TableFieldList: "the sort and filter menus",
  TableFilterButton: "the filters in the toolbar",
  TableInlineFilterAdd: "DataTableInlineFilter",
  TableRangeFilter: "the filter menus",
  TableRuleDate: "the filter menus",
  TableRuleField: "the filter menus",
  TableRuleJoin: "the filter menus",
  TableRuleOperator: "the filter menus",
  TableRuleOptions: "the filter menus",
  TableRuleValue: "the filter menus",
  TableSliderFilterFields: "the slider filters",
  TableSortMenuItem: "DataTableSortMenu",
  TableViewMenuItem: "DataTableViewMenu",
}
/** True of most pieces, and said once at the top of the page. */
const EVERYWHERE = new Set(["class", "children"])

/** The blocks are full screens, with a page each. */
const isBlock = (name: string) =>
  existsSync(resolve(root, "src/registry/svelte/blocks", name))

describe("the Svelte docs", () => {
  it("read the props from the source", () => {
    expect(propsOf("components/data-table-search-filter.svelte")).toEqual(
      expect.arrayContaining(["bind:value", "debounceMs", "onValueChange"]),
    )
    expect(propsOf("components/data-table-column-actions.svelte")).toContain(
      "isActive",
    )
    expect(propsOf("components/data-table-faceted-filter.svelte")).toEqual(
      expect.arrayContaining(["accessorKey", "trigger", "title", "options"]),
    )
    expect(propsOf("core/data-table-root.svelte")).toContain("bind:sorting")
  })

  it.each(
    components
      .map(file => ({ name: nameOf(file), file }))
      .filter(({ name }) => !(name in INTERNAL)),
  )("cover $name", ({ name, file }) => {
    const text = about(name)
    expect(text, `${name} is on no page`).not.toBe("")
    expect(
      propsOf(file).filter(prop => !EVERYWHERE.has(prop) && !named(text, prop)),
    ).toEqual([])
  })

  it("lists only pieces that exist as internal", () => {
    expect(Object.keys(INTERNAL).filter(name => !twins.has(name))).toEqual([])
  })

  it("cover every type, column setting and config option", () => {
    const types = read(resolve(tree, "types.ts"))
    const keys = ["ColumnMeta", "DataTableConfig"].flatMap(name => {
      const start = types.search(new RegExp(`interface ${name}\\b`))
      const indent = name === "ColumnMeta" ? "    " : "  "
      const body = types.slice(
        start,
        types.indexOf(`\n${indent.slice(2)}}\n`, start),
      )
      return [...body.matchAll(new RegExp(`^${indent}(\\w+)\\??:`, "gm"))].map(
        match => match[1]!,
      )
    })
    expect(keys.length).toBeGreaterThan(25)
    const names = [
      ...types.matchAll(/^export (?:type|interface) (DataTable\w+)/gm),
    ].map(match => match[1]!)
    expect([...keys, ...names].filter(name => about(name) === "")).toEqual([])
  })

  it("name only what exists", () => {
    const source = files.map(file => read(resolve(tree, file))).join("\n")
    const known = new Set([
      ...files.map(file => nameOf(file).replace(/\.svelte$/, "")),
      ...[
        ...source.matchAll(
          /^export (?:\w+ )*?(?:type|interface|function|const) (\w+)/gm,
        ),
      ].map(match => match[1]!),
    ])
    const text = sections.join("\n")
    const names = [
      ...text.matchAll(/(?<![\w-])((?:DataTable|DataGrid)\w*)/g),
    ].map(match => match[1]!)
    expect([...new Set(names)].filter(name => !known.has(name))).toEqual([])

    const paths = [
      ...text.matchAll(/#lib\/components\/niko-table\/([\w./-]+\w)/g),
    ].map(match => match[1]!)
    expect(
      paths.filter(
        path =>
          !files.includes(path) &&
          !files.includes(path.replace(/\.js$/, ".ts")),
      ),
    ).toEqual([])

    const items = [...text.matchAll(/r-svelte\/([\w-]+)\.json/g)].map(
      match => match[1]!,
    )
    expect(
      items.filter(
        name => !existsSync(resolve(root, `public/r-svelte/${name}.json`)),
      ),
    ).toEqual([])
  })

  it("list every install item", () => {
    const { items } = JSON.parse(
      read(resolve(root, "public/r-svelte/registry.json")),
    ) as { items: { name: string }[] }
    const page = read(resolve(docs, "getting-started/components.mdx"))
    expect(
      items.filter(({ name }) => !isBlock(name) && !named(page, name)),
    ).toEqual([])
  })

  it("list every column variant", () => {
    const constants = read(resolve(tree, "lib/constants.ts"))
    const block = constants.slice(constants.indexOf("FILTER_VARIANTS = {"))
    const variants = [
      ...block.slice(0, block.indexOf("}")).matchAll(/: "(\w+)"/g),
    ].map(match => match[1]!)
    const row = sections.join("\n").match(/^\| `variant` .*`text`.*$/m)![0]
    expect(variants.filter(name => !row.includes(`\`${name}\``))).toEqual([])
  })

  it("cover the functions a user calls", () => {
    const names = files.flatMap(file =>
      [...codeOf(file).matchAll(/^export (?:async )?function (use\w+)/gm)].map(
        match => match[1]!,
      ),
    )
    expect(names.length).toBeGreaterThan(5)
    expect(names.filter(name => about(name) === "")).toEqual([])
  })

  it("link only to sections that exist", () => {
    const pages = list(docs).filter(file => file.endsWith(".mdx"))
    const textOf = (file: string) => read(resolve(docs, file))
    /** Section ids as the site makes them; a second "Props" is `props-1`. */
    const ids = new Map(
      pages.map(file => [
        `/svelte/${file.replace(/(^|\/)index\.mdx$|\.mdx$/, "")}`.replace(
          /\/$/,
          "",
        ),
        [
          ...textOf(file)
            .replace(/^\s*```[\s\S]*?^\s*```/gm, "")
            .matchAll(/^#{2,6} (.+)$/gm),
        ].map(([, title]) =>
          title!
            .toLowerCase()
            .replace(/[^\p{L}\p{N}\-_ ]/gu, "")
            .replaceAll(" ", "-"),
        ),
      ]),
    )
    const links = pages.flatMap(file =>
      [...textOf(file).matchAll(/\]\((\/svelte[^)#]*)#([^)]+)\)/g)].map(
        ([, page, id]) => ({ file, page: page!, id: id! }),
      ),
    )
    expect(links.length).toBeGreaterThan(200)
    expect(
      links.filter(
        ({ page, id }) =>
          !ids.get(page)?.includes(id.replace(/-\d+$/, "")) &&
          !ids.get(page)?.includes(id),
      ),
    ).toEqual([])
  })

  it("use no em dashes", () => {
    expect(sections.filter(text => text.includes("—"))).toEqual([])
  })

  // Task 11 writes the page.
  it.runIf(
    existsSync(resolve(docs, "getting-started/manual-installation.mdx")),
  )("name every package and shadcn-svelte piece a copy by hand needs", () => {
    const { items } = JSON.parse(
      read(resolve(root, "public/r-svelte/registry.json")),
    ) as {
      items: {
        name: string
        dependencies?: string[]
        registryDependencies?: string[]
      }[]
    }
    const pieces = items.filter(({ name }) => !isBlock(name))
    const needed = pieces.flatMap(item => [
      ...(item.dependencies ?? []).map(name => name.replace(/@\^.*$/, "")),
      ...(item.registryDependencies ?? []).filter(
        name => !name.startsWith("http"),
      ),
    ])
    const page = read(resolve(docs, "getting-started/manual-installation.mdx"))
    expect([...new Set(needed)].filter(name => !named(page, name))).toEqual([])
  })
})
