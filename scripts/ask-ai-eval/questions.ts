/**
 * The questions Ask AI is tested on, and what a right answer has to contain.
 * Fixed before the models run: changing one means running every model again.
 * `must`: every pattern has to be in the text the reader sees.
 * `fresh`: written after the docs search was last tuned, so it was never tuned on it.
 */
export interface Question {
  q: string
  must: RegExp[]
  fresh?: true
}

export const QUESTIONS: Question[] = [
  { q: "How do I add pagination to my table?", must: [/DataTablePagination/] },
  {
    q: "How do I add a search box to the table?",
    must: [/DataTableSearchFilter/],
  },
  {
    q: "Build a faceted filter table",
    must: [/DataTable(Column)?FacetedFilter/],
  },
  {
    q: "How do I let users hide and show columns?",
    must: [/DataTableViewMenu|ColumnHide/],
  },
  {
    q: "How do I add row selection with bulk actions?",
    must: [/DataTableSelectionBar|DataTableSelect|enableRowSelection/],
  },
  {
    q: "How do I pin a column to the left?",
    must: [/ColumnPin|enablePinning|\bstart\b/i],
  },
  {
    q: "How do I make columns resizable?",
    must: [/DataTableColumnResize/],
  },
  {
    q: "How do I reorder rows with drag and drop?",
    must: [/DataTableRowDnd|DataTableDndBody|DataTableRowDragHandle/],
  },
  {
    q: "How do I reorder columns with drag and drop?",
    must: [/DataTableColumnDnd|DataTableDraggableHeader|DataTableDndHeader/],
  },
  {
    q: "How do I show 100000 rows without lag?",
    must: [/DataTableVirtualized|virtuali[sz]/i],
  },
  {
    q: "How do I build an infinite scroll table?",
    must: [/onNearEnd|onScrolledBottom|LoadingMore/],
  },
  { q: "How do I add an export to CSV button?", must: [/TableExportButton/] },
  {
    q: "How do I add a date range filter?",
    must: [/DataTable(Column)?DateFilter/],
  },
  {
    q: "How do I add a price slider filter?",
    must: [/DataTable(Column)?SliderFilter/],
  },
  {
    q: "Set up server-side pagination with Nuqs",
    must: [/useQueryState|nuqs/i],
  },
  {
    q: "Which option tells the table that the server does the pagination?",
    must: [/manualPagination/],
  },
  {
    q: "How do I show a loading state while data loads?",
    must: [/isLoading|DataTableSkeleton|DataTableLoading/],
  },
  {
    q: "How do I show a message when the table is empty?",
    must: [/DataTableEmpty/],
  },
  {
    q: "How do I expand a row to show details?",
    must: [/enableExpanding|expandedContent|getRowCanExpand|ExpandColumn/i],
  },
  {
    q: "How do I add a right click menu to rows?",
    must: [/DataTableRowContextMenuSlot/],
  },
  {
    q: "How do I add a clear filters button?",
    must: [/DataTableClearFilter/],
  },
  {
    q: "How do I add a sort menu to the toolbar?",
    must: [/DataTableSortMenu/],
  },
  {
    q: "How do I install Niko Table?",
    must: [/shadcn(@latest)? add/, /@niko-table\/data-table/],
  },
  {
    q: "How do I change the page size options?",
    must: [/pageSizeOptions/],
  },
  { q: "Create an editable Niko Grid", must: [/useDataGrid|DataGrid/] },
  { q: "How do I validate cells in the grid?", must: [/validat/i] },
  {
    q: "How do I save only the edited rows from the grid?",
    must: [/useGridChanges|getChangeSet|GridChanges/],
  },
  {
    q: "Can users paste from Excel into the grid?",
    must: [/paste/i, /^(?!.*(cannot|can't|not supported|does not support))/is],
  },
  {
    q: "Does Niko Table work with Radix, or only Base UI?",
    must: [/Radix/, /\byes\b|\bboth\b/i],
  },
  {
    q: "What is the difference between Niko Table and Niko Grid?",
    must: [
      /Niko Grid[^.]*(edit|spreadsheet|typing|cells)/i,
      /^(?!.*Niko Table is[^.]*(editable|built on top of Niko Grid))/is,
    ],
  },

  {
    q: "How do I stop one column from being sorted?",
    must: [/enableSorting/],
    fresh: true,
  },
  {
    q: "How do I make sure a column can never be hidden?",
    must: [/enableHiding/],
    fresh: true,
  },
  {
    q: "How do I make the table start sorted by date?",
    must: [/initialState/],
    fresh: true,
  },
  {
    q: "How do I run my own code when someone clicks a row?",
    must: [/onRowClick/],
    fresh: true,
  },
  {
    q: "How do I read the table inside my own component?",
    must: [/useDataTable\b/],
    fresh: true,
  },
  {
    q: "How do I show a different message when the filters match nothing?",
    must: [/DataTableEmptyFilteredMessage/],
    fresh: true,
  },
  {
    q: "How do I change the name of the CSV file?",
    must: [/\bfilename\b/],
    fresh: true,
  },
  {
    q: "Can I export only the rows I selected?",
    must: [/onlySelected/],
    fresh: true,
  },
  {
    q: "How do I let people change the column order from a menu?",
    must: [/DataTableViewDndMenu/],
    fresh: true,
  },
  {
    q: "How do I update Niko Table to the newest version?",
    must: [/--overwrite/],
    fresh: true,
  },
  {
    q: "How do I see which files an install will change before it runs?",
    must: [/--dry-run/],
    fresh: true,
  },
  {
    q: "Is Niko Table free to use in a paid product?",
    must: [/\bMIT\b|\byes\b/i],
    fresh: true,
  },
  {
    q: "How do I drag a value down to fill more cells?",
    must: [/DataGridFillHandle/],
    fresh: true,
  },
  {
    q: "How do I show the sum of the selected cells in the grid?",
    must: [/DataGridStatusBar/],
    fresh: true,
  },
  {
    q: "Which grid cell gives me a dropdown I can search in?",
    must: [/GridComboboxCell/],
    fresh: true,
  },
  {
    q: "How do I add a new row to the grid from a button?",
    must: [/addRows|insertRows/],
    fresh: true,
  },
  {
    q: "How do I delete a row from the grid in code?",
    must: [/removeRows?\b/],
    fresh: true,
  },
  {
    q: "What do you suggest for fetching and caching rows from my API?",
    must: [/TanStack Query|useQuery\b/i],
    fresh: true,
  },
  {
    q: "How do I use my database ids as the row ids?",
    must: [/getRowId/],
    fresh: true,
  },
  {
    q: "What do I wrap the search box and filters in, above the table?",
    must: [/DataTableToolbarSection/],
    fresh: true,
  },
]
