/**
 * Every component a user nests, with each prop and event, and every function
 * they call, is in the Vue docs. Checked in the sections that name it.
 */
import { readFileSync, readdirSync } from "node:fs"
import { resolve } from "node:path"
import type { Component } from "vue"
import { describe, expect, it } from "vitest"

const docs = resolve(import.meta.dirname, "../../src/content/docs/vue")
const sections = readdirSync(docs, { recursive: true, encoding: "utf8" })
  .filter(file => file.endsWith(".mdx"))
  .flatMap(file => readFileSync(resolve(docs, file), "utf8").split(/^(?=## )/m))

const hyphenate = (name: string) =>
  name.replace(/\B([A-Z])/g, "-$1").toLowerCase()
const named = (text: string, name: string) =>
  new RegExp(`(?<![\\w-])${name}(?![\\w-])`).test(text)
const about = (name: string) =>
  sections.filter(text => named(text, name)).join("\n")

// A `Table*` piece with a `DataTable*` twin is documented there.
const wrapped = new Set(
  Object.keys(
    import.meta.glob(
      "../../src/registry/vue/niko-table/components/DataTable*.vue",
    ),
  ).map(path => path.split("/DataTable").at(-1)),
)
const unwrapped = Object.fromEntries(
  Object.entries(
    import.meta.glob<Component>(
      "../../src/registry/vue/niko-table/filters/Table*.vue",
      { eager: true, import: "default" },
    ),
  ).filter(([path]) => !wrapped.has(path.split("/Table").at(-1))),
)

const components = Object.entries({
  ...unwrapped,
  ...import.meta.glob<Component>(
    "../../src/registry/vue/niko-table/{components,core,grid}/**/DataTable*.vue",
    { eager: true, import: "default" },
  ),
  ...import.meta.glob<Component>(
    "../../src/registry/vue/niko-table/grid/**/*.vue",
    { eager: true, import: "default" },
  ),
}).map(([path, component]) => ({
  name: path.split("/").at(-1)!.replace(".vue", ""),
  component: component as { props?: object; emits?: string[] },
}))

/** Drawn by another piece, not nested by a user. Say by which. */
const INTERNAL: Record<string, string> = {
  DataTableBodyRow: "DataTableBody",
  DataTableColumnResizeHandle: "DataTableHeader",
  DataTableColumnResizeLine: "DataTable",
  DataTableDraggableHead: "DataTableColumnDndProvider",
  DataTableDraggableRow: "DataTableRowDndProvider",
  DataTableExpandedRow: "DataTableBody",
  DataTableGroupedCell: "DataTableBodyRow",
  DataTableGroupedRow: "DataTableBody",
  GridCellButton: "GridCellDisplay",
  GridColumnRename: "DataGridColumns",
  GridComboboxEditor: "GridComboboxCell, GridSelectCell",
  GridDateEditor: "GridDateCell",
  GridTextEditor: "GridTextCell, GridNumberCell",
  TableColumnOptionsLabel: "the `*Options` pieces",
  TableDateCalendar: "the date filters",
  TableFacetedFilterContent: "DataTableFacetedFilter",
  TableFieldList:
    "DataTableSortMenu, DataTableFilterMenu, DataTableInlineFilter",
  TableFilterButton: "the filters in the toolbar",
  TableInlineFilterAdd: "DataTableInlineFilter",
  TableRangeFilter: "TableRuleValue",
  TableRuleDate: "TableRuleValue",
  TableRuleField: "DataTableFilterMenu, DataTableInlineFilter",
  TableRuleJoin: "DataTableFilterMenu, DataTableInlineFilter",
  TableRuleOperator: "DataTableFilterMenu, DataTableInlineFilter",
  TableRuleOptions: "TableRuleValue",
  TableRuleValue: "DataTableFilterMenu, DataTableInlineFilter",
  TableSliderFilterFields: "the slider filters",
  TableSortMenuItem: "DataTableSortMenu",
  TableViewMenuItem: "DataTableViewMenu, DataTableViewDndMenu",
}
/** True of every piece, and said once at the top of the page. */
const EVERYWHERE = new Set(["class"])

/** As written in a template: `page-size`, `@page-change`, `v-model:sorting`. */
function wordsFor({ props, emits }: (typeof components)[number]["component"]) {
  const updates = new Set(
    (emits ?? [])
      .filter(name => name.startsWith("update:"))
      .map(name => name.slice(7)),
  )
  return [
    ...Object.keys(props ?? {}).map(name =>
      /^on[A-Z]/.test(name)
        ? `@${hyphenate(name[2]!.toLowerCase() + name.slice(3))}`
        : name === "modelValue"
          ? "v-model"
          : updates.has(name)
            ? `v-model:${hyphenate(name)}`
            : hyphenate(name),
    ),
    ...(emits ?? [])
      .filter(name => !name.startsWith("update:"))
      .map(name => `@${hyphenate(name)}`),
    // `defineModel` adds a `modelModifiers` prop.
  ].filter(word => !EVERYWHERE.has(word) && !word.endsWith("-modifiers"))
}

describe("the Vue docs", () => {
  it.each(components.filter(({ name }) => !(name in INTERNAL)))(
    "cover $name",
    ({ name, component }) => {
      const text = about(name)
      expect(text, `${name} is on no page`).not.toBe("")
      expect(wordsFor(component).filter(word => !text.includes(word))).toEqual(
        [],
      )
    },
  )

  it("cover every type, column setting and config option", () => {
    const types = readFileSync(
      resolve(docs, "../../../registry/vue/niko-table/types.ts"),
      "utf8",
    )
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
    const tree = resolve(docs, "../../../registry/vue/niko-table")
    const files = readdirSync(tree, { recursive: true, encoding: "utf8" })
    const source = files
      .filter(file => /\.(ts|vue)$/.test(file))
      .map(file => readFileSync(resolve(tree, file), "utf8"))
      .join("\n")
    const known = new Set([
      ...files.map(file =>
        file
          .split("/")
          .at(-1)!
          .replace(/\.\w+$/, ""),
      ),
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
    // `DataTable*` in a sentence.
    const unknown = names.filter(name => !known.has(name))
    expect([...new Set(unknown)]).toEqual([])

    const paths = [
      ...text.matchAll(/@\/components\/niko-table\/([\w./-]+\w)/g),
    ].map(match => match[1]!)
    expect(
      paths.filter(
        path =>
          !["", ".ts", ".vue"].some(end => files.includes(`${path}${end}`)),
      ),
    ).toEqual([])
  })

  it("list every column variant", () => {
    const constants = readFileSync(
      resolve(docs, "../../../registry/vue/niko-table/lib/constants.ts"),
      "utf8",
    )
    const block = constants.slice(constants.indexOf("FILTER_VARIANTS = {"))
    const variants = [
      ...block.slice(0, block.indexOf("}")).matchAll(/: "(\w+)"/g),
    ].map(match => match[1]!)
    const row = sections.join("\n").match(/^\| `variant` .*$/m)![0]
    expect(variants.filter(name => !row.includes(`\`${name}\``))).toEqual([])
  })

  it("show templates to copy, not render functions", () => {
    const examples = resolve(docs, "../../../registry/vue/examples/niko-table")
    const code = [
      ...sections,
      ...readdirSync(examples, { recursive: true, encoding: "utf8" })
        .filter(file => file.endsWith(".vue"))
        .map(file => readFileSync(resolve(examples, file), "utf8")),
    ]
    expect(code.filter(text => /(?<![\w.])h\(/.test(text))).toEqual([])
  })

  it("name every package and shadcn-vue piece a copy by hand needs", () => {
    const { items } = JSON.parse(
      readFileSync(
        resolve(docs, "../../../../public/r-vue/registry.json"),
        "utf8",
      ),
    ) as {
      items: { dependencies?: string[]; registryDependencies?: string[] }[]
    }
    const needed = items.flatMap(item => [
      ...(item.dependencies ?? []).map(name => name.replace(/@\^.*$/, "")),
      ...(item.registryDependencies ?? []).filter(
        name => !name.startsWith("http"),
      ),
    ])
    const page = readFileSync(
      resolve(docs, "getting-started/manual-installation.mdx"),
      "utf8",
    )
    expect([...new Set(needed)].filter(name => !named(page, name))).toEqual([])
  })

  it("cover the functions a user calls", () => {
    const tree = resolve(docs, "../../../registry/vue/niko-table")
    const names = ["lib", "grid/lib"].flatMap(folder =>
      readdirSync(resolve(tree, folder))
        .filter(file => file.startsWith("use-"))
        .flatMap(file => [
          ...readFileSync(resolve(tree, folder, file), "utf8").matchAll(
            /^export (?:async )?function (use\w+)/gm,
          ),
        ])
        .map(match => match[1]!),
    )
    expect(names.filter(name => about(name) === "")).toEqual([])
  })
})
