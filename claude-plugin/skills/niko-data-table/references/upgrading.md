# Names that changed in TanStack Table v9

### Upgrading an existing install

Copied v8 code keeps working until you bump the dependency and re-add the components. Then expect these changes:

| v8                                       | v9                                                                                           |
| ---------------------------------------- | -------------------------------------------------------------------------------------------- |
| `useReactTable` + `get*RowModel` options | `useTable` + `features`                                                                      |
| `table.getState().x`                     | `table.state.x`                                                                              |
| `VisibilityState`                        | `ColumnVisibilityState`                                                                      |
| `columnPinning: { left, right }`         | `columnPinning: { start, end }`                                                              |
| `createColumnHelper<TData>()`            | `createDataTableColumnHelper<TData>()` (or `createColumnHelper<DataTableFeatures, TData>()`) |
| `sortingFn` on a column                  | `sortFn` (v9 ignores the old name, with no error)                                            |
