/**
 * Every piece that draws something takes `class`, as the docs say. A new piece
 * is tested by itself: give it a line in `NEEDS` if it draws nothing without
 * more, or in `NONE` if there is no element to put a class on.
 */
import { fireEvent, render, waitFor } from "@testing-library/svelte"
import { createRawSnippet, type Component, type ComponentProps } from "svelte"
import { expect, it } from "vitest"
import Around from "./fixtures/Around.svelte"

const files = import.meta.glob<{ default: Component<Record<string, unknown>> }>(
  "../../src/registry/svelte/niko-table/{core,components,filters}/*.svelte",
  { eager: true },
)
const pieces = Object.fromEntries(
  Object.entries(files).map(([path, { default: Piece }]) => [
    path.split("/").at(-1)!.replace(".svelte", ""),
    Piece,
  ]),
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

it("names only pieces that exist", () => {
  expect([...NONE, ...Object.keys(NEEDS)].filter(n => !pieces[n])).toEqual([])
})
