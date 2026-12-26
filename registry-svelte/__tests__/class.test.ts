/**
 * Every piece that draws something takes `class`, as the docs say. A new piece
 * is tested by itself: give it a line in `NEEDS` if it draws nothing without
 * more, or in `NONE` if there is no element to put a class on.
 */
import { fireEvent, render, waitFor } from "@testing-library/svelte"
import { createRawSnippet, type Component, type ComponentProps } from "svelte"
import { expect, it } from "vitest"
import { componentIn } from "../names"
import Around from "./fixtures/Around.svelte"
import AroundGrid from "./fixtures/AroundGrid.svelte"
import { resolveCell } from "./grid/values"

type Files = Record<string, { default: Component<Record<string, unknown>> }>

const byName = (files: Files) =>
  Object.fromEntries(
    Object.entries(files).map(([path, { default: Piece }]) => [
      componentIn(path),
      Piece,
    ]),
  )
const pieces = byName(
  import.meta.glob(
    "../../src/registry/svelte/niko-table/{core,components,filters}/*.svelte",
    { eager: true },
  ),
)
const gridPieces = byName(
  import.meta.glob("../../src/registry/svelte/niko-table/grid/**/*.svelte", {
    eager: true,
  }),
)

const NONE = [
  // They draw only what you put in them.
  "DataTableAside",
  "DataTableCellContent",
  "DataTableColumnDndProvider",
  "DataTableColumnHeaderRoot",
  "DataTableGroupedRows",
  "DataTableRoot",
  "DataTableRowContextMenu",
  "DataTableRowDndProvider",
  "DataTableRowMenuScope",
  "RowMenuSub",
  // They turn something on, and draw nothing.
  "DataTableColumnAutoFit",
  "DataTableColumnResize",
  "DataTableReady",
  // Other pieces draw them. You do not nest them.
  "DataTableBodyRow",
  "DataTableColumnResizeHandle",
  "DataTableColumnResizeLine",
  "DataTableDraggableHead",
  "DataTableDraggableRow",
  "DataTableExpandedRow",
  "DataTableGroupedCell",
  "DataTableGroupedRow",
  "DataTableGroupedRowCells",
  "TableColumnOptionsLabel",
  "TableDateCalendar",
  "TableFieldList",
  "TableInlineFilterAdd",
  "TableRuleDate",
  "TableRuleField",
  "TableRuleJoin",
  "TableRuleOperator",
  "TableRuleOptions",
  "TableRuleValue",
  "TableSliderFilterFields",
  "TableSortMenuItem",
  "TableViewMenuItem",
]

const text = createRawSnippet(() => ({ render: () => "<span>text</span>" }))
const breaks = createRawSnippet(() => {
  throw new Error("broken")
})
const rule = {
  id: "age",
  filterId: "one",
  variant: "range",
  operator: "between",
  value: ["", ""],
}
const list = { options: [], selectedValues: new Set(), onSelect: () => {} }

const NEEDS: Record<string, Omit<ComponentProps<typeof Around>, "Piece">> = {
  DataTableClearFilter: { search: "Person" },
  DataTableColumnFilter: { given: { children: text } },
  DataTableEmptyBody: { at: "body", rows: 0 },
  DataTableEmptyFilteredMessage: { given: { isFiltered: true } },
  DataTableErrorBoundary: { given: { children: breaks } },
  DataTableLoading: { at: "body", isLoading: true },
  DataTableLoadingMore: { at: "body", given: { isFetching: true } },
  DataTableFilterPrompt: { given: { models: [] } },
  DataTableRowContextMenuSlot: { at: "body" },
  DataTableRowDragHandle: { at: "cell" },
  DataTableSelectionBar: { given: { selectedCount: 1 } },
  DataTableSkeleton: { at: "body", isLoading: true },
  TableClearFilter: { search: "Person" },
  TableDndList: { given: { items: [], children: text } },
  TableDndListItem: { given: { rowId: "two", index: 0 } },
  TableFacetedFilterContent: { given: list },
  TableFilterButton: { given: { isActive: false, onClear: () => {} } },
  TableFilterPrompt: { given: { models: [] } },
  TableRangeFilter: { given: { rule } },
}

it.each(Object.entries(pieces).filter(([name]) => !NONE.includes(name)))(
  "%s",
  async (name, Piece) => {
    const { given, ...around } = NEEDS[name] ?? {}
    render(Around, {
      Piece,
      given: { ...given, class: "mine p-0" },
      ...around,
    })
    if (name === "DataTableRowContextMenuSlot")
      await fireEvent.contextMenu(document.querySelector("tr[data-row-id]")!)
    await waitFor(() => {
      const element = document.querySelector(".mine")
      expect(element).not.toBeNull()
      // Merged with `cn()`: yours wins, and the piece's own padding is gone.
      expect(element!.className).not.toMatch(/(^| )p[xy]?-[1-9]/)
    })
  },
)

const NONE_IN_GRID = [
  // They draw only what you put in them.
  "DataGridColumns",
  "GridRowMenu",
  // They turn something on, and draw nothing.
  "DataGridClipboard",
  "DataGridCrossHighlight",
  "DataGridFillHandle",
  "DataGridMove",
  // It takes `class`, but its line is there only while someone drags.
  "DataGridRowReorder",
  // Other pieces draw them. You do not nest them.
  "GridColumnRename",
  "GridComboboxEditor",
  "GridDateEditor",
  "GridEditorTrigger",
  "GridMarchingAnts",
  "GridTextEditor",
]

const choice = { options: [], placeholder: "Pick" }
const cell = (given = {}) => ({ at: "cell" as const, given })
const GRID_NEEDS: Record<
  string,
  Partial<Omit<ComponentProps<typeof AroundGrid>, "Piece">>
> = {
  DataGridCell: { at: "itself" },
  DataGridStatusBar: { given: { minCells: 1 } },
  GridCellButton: cell(),
  GridCellDisplay: cell(),
  GridCheckboxCell: cell(),
  GridColumnMenuOptions: { at: "menu" },
  GridComboboxCell: cell(choice),
  GridDateCell: cell(),
  GridNumberCell: cell({ resolveCell }),
  GridSelectCell: cell(choice),
  GridTextCell: cell({ resolveCell }),
}

it.each(
  Object.entries(gridPieces)
    .filter(([name]) => !NONE_IN_GRID.includes(name))
    .flatMap(([name, Piece]) => {
      const { at = "grid", given } = GRID_NEEDS[name] ?? {}
      const row = { name, Piece, at, given }
      // While one edits, a cell draws another element.
      return /^Grid(Text|Number|Select|Combobox|Date)Cell$/.test(name)
        ? [
            { ...row, title: name, isEditing: false },
            { ...row, title: `${name}, editing`, isEditing: true },
          ]
        : [{ ...row, title: name, isEditing: false }]
    }),
)("$title", async ({ name, Piece, at, given, isEditing }) => {
  render(AroundGrid, {
    Piece,
    at,
    isEditing,
    given: { ...given, class: "mine p-0" },
  })
  if (name === "DataGridStatusBar") {
    const at = document.querySelector("[data-cell]")!
    await fireEvent.mouseDown(at, { button: 0 })
    await fireEvent.mouseUp(window)
  }
  await waitFor(() => {
    const element = document.querySelector(".mine")
    expect(element).not.toBeNull()
    expect(element!.className).not.toMatch(/(^| )p[xy]?-[1-9]/)
  })
})

it("names only pieces that exist", () => {
  expect([...NONE, ...Object.keys(NEEDS)].filter(n => !pieces[n])).toEqual([])
  expect(
    [...NONE_IN_GRID, ...Object.keys(GRID_NEEDS)].filter(n => !gridPieces[n]),
  ).toEqual([])
})
