# Which piece needs which feature group

#### Trimming it down

The shipped file registers every feature, so everything works on day one. You own the file. Delete the groups your tables never use, and they drop out of your bundle:

File `components/niko-table/lib/data-table-features.ts`:

```tsx
// A table that only sorts.
export const features = tableFeatures({
  ...coreFeatures,
  ...sortingFeatures,
}) as DataTableFeatures
```

| Group                | Keep it when you use                                         |
| -------------------- | ------------------------------------------------------------ |
| `coreFeatures`       | Always. Headers and bodies need it for column layout.        |
| `filteringFeatures`  | Search, any filter, filter menus                             |
| `sortingFeatures`    | Sort menus and sort buttons                                  |
| `expandingFeatures`  | Expandable rows, tree tables                                 |
| `groupingFeatures`   | `DataTableGroupedRows`, column grouping (includes expanding) |
| `paginationFeatures` | `DataTablePagination`                                        |
| `selectionFeatures`  | Row checkboxes, `DataTableSelectionBar`, "export selected"   |

You can also delete single `sortFns` and `aggregationFns` inside a group.

**Watch out:** the types still list every feature, so TypeScript does not warn you. A piece whose group is missing fails when it renders.
