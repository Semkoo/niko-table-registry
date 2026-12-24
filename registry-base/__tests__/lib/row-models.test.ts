/**
 * `lib/row-models.ts` must give the rows TanStack Table's own row models give,
 * in the same order: every check runs one table through both.
 */
import { act, renderHook } from "@testing-library/react"
import {
  constructSortFn,
  createCoreRowModel,
  createFilteredRowModel,
  createSortedRowModel,
  sortFn_text,
  tableFeatures,
  useTable,
  type SortFnDef,
} from "@tanstack/react-table"
import { describe, expect, it } from "vitest"

import {
  coreFeatures,
  features,
  filteringFeatures,
  paginationFeatures,
  type DataTableFeatures,
} from "@/components/niko-table/lib/data-table-features"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Item = { id: string; value?: unknown; team?: string; subRows?: Item[] }
type TableOptions = Parameters<typeof useTable<DataTableFeatures, Item>>[0]
type Options = Omit<TableOptions, "features" | "data" | "columns"> & {
  data: Item[]
  columns: DataTableColumnDef<Item>[]
}

const tanstack = tableFeatures({
  ...features,
  coreRowModel: createCoreRowModel(),
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
}) as DataTableFeatures

/** One table on Niko Table's row models and one on TanStack's. */
const twoTables = (initialProps: Options) =>
  renderHook(
    (options: Options) => ({
      ours: useTable<DataTableFeatures, Item>({ features, ...options }),
      theirs: useTable<DataTableFeatures, Item>({
        features: tanstack,
        ...options,
      }),
    }),
    { initialProps },
  )
type Tables = ReturnType<typeof twoTables>["result"]["current"]

const picture = (table: Tables["ours"]) => {
  const core = table.getCoreRowModel()
  const sorted = table.getSortedRowModel()
  return {
    core: core.rows.map(row => [row.id, row.index, row.depth, row.original]),
    coreFlat: core.flatRows.map(row => row.id),
    byId: Object.fromEntries(
      Object.entries(core.rowsById).map(([id, row]) => [id, row.original]),
    ),
    sorted: sorted.rows.map(row => [row.id, row.getValue("value")]),
    sortedFlat: sorted.flatRows.map(row => row.id),
    subRows: sorted.rows.map(row => row.subRows.map(sub => sub.id)),
    shown: table.getRowModel().rows.map(row => row.id),
  }
}
const expectSame = ({ ours, theirs }: Tables) =>
  expect(picture(ours)).toEqual(picture(theirs))

/** Rows cycling through `values`, so equal values sit far apart. */
const rowsOf = (values: unknown[], count = values.length * 7): Item[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `r${i}`,
    // 11: no list here has a length it shares a divisor with.
    value: values[(i * 11) % values.length],
    team: ["b", "a", "c"][i % 3],
  }))

const COLUMNS: Options["columns"] = [{ accessorKey: "value" }]
const DATA = rowsOf(["a", "b"], 60)

describe("sorted rows", () => {
  const VALUES: Record<string, unknown[]> = {
    words: ["Berlin", "ada", "Ada", "zoe", "", "Émile", "bob", "Bob 2"],
    "text with numbers": ["item10", "item2", "Item2", "item02", "10", "9", "x"],
    numbers: [3, -1, 0, 2.5, 1e9, -0, 7],
    dates: [5, 1, 9, 5, 2].map(day => new Date(Date.UTC(2026, 0, day))),
    booleans: [true, false],
    "words with gaps": ["b", undefined, "a", undefined, "c"],
    "numbers with gaps": [2, undefined, -3, 0, undefined],
    "dates with gaps": [new Date(3), undefined, new Date(1), undefined],
    "text with nulls": ["b", null, "a", "", null],
    "numbers with nulls": [2, null, -3, 5, null],
  }
  const SORT_FNS = [
    "auto",
    "alphanumeric",
    "alphanumericCaseSensitive",
    "basic",
    "datetime",
    "text",
    "textCaseSensitive",
  ] as const

  /** Whether a sort function can put `values` in one order at all. */
  const hasOrder = (
    values: unknown[],
    { sort, resolveDataValue = v => v }: Partial<SortFnDef<never, never>>,
  ) => {
    const compare = (a: unknown, b: unknown) =>
      Math.sign(
        (sort as (a: unknown, b: unknown) => number)(
          resolveDataValue(a),
          resolveDataValue(b),
        ),
      )
    return values.every(a =>
      values.every(
        b =>
          compare(a, b) === -compare(b, a) &&
          values.every(
            c => compare(a, b) > 0 || compare(b, c) > 0 || compare(a, c) <= 0,
          ),
      ),
    )
  }

  it.each(Object.entries(VALUES))(
    "orders %s as TanStack does, in every setting",
    (_name, values) => {
      const data = rowsOf(values)
      for (const sortFn of SORT_FNS) {
        for (const sortUndefined of [1, -1, "first", "last", false] as const) {
          for (const desc of [false, true]) {
            for (const invertSorting of [false, true]) {
              const { result, unmount } = twoTables({
                data,
                columns: [
                  {
                    accessorKey: "value",
                    sortFn,
                    invertSorting,
                    sortUndefined,
                  },
                ],
                getRowId: row => row.id,
                state: { sorting: [{ id: "value", desc }] },
              })
              // A word is neither above nor below a null, for example: then
              // no order is the right one, and TanStack's is not one either.
              const comparable = hasOrder(
                sortUndefined ? values.filter(v => v !== undefined) : values,
                result.current.ours.getColumn("value")!.getSortFn(),
              )
              if (comparable) expectSame(result.current)
              else expect([sortFn, sortUndefined]).not.toEqual(["auto", 1])
              unmount()
            }
          }
        }
      }
    },
  )

  it("sorts by several columns, the first one first", () => {
    const { result, rerender } = twoTables({
      data: rowsOf(["b", "a", undefined, "B", "c"], 90),
      columns: [
        { accessorKey: "value" },
        { accessorKey: "team" },
        { accessorKey: "id", enableSorting: false },
      ],
    })
    const sorts = [
      [["team", false]],
      [
        ["team", false],
        ["value", true],
      ],
      [
        ["value", false],
        ["team", true],
      ],
      // Neither sorts: one may not, and one is not a column.
      [["id", true]],
      [
        ["id", true],
        ["missing", true],
        ["team", true],
      ],
      [],
    ] as [string, boolean][][]
    for (const sort of sorts) {
      rerender({
        ...optionsOf(result.current),
        state: { sorting: sort.map(([id, desc]) => ({ id, desc })) },
      })
      expectSame(result.current)
    }
  })

  it("follows a column's own sort function, whatever it compares", () => {
    const byLength = constructSortFn({
      resolveDataValue: (value: unknown) => String(value).length,
      sort: (a: number, b: number) => a - b,
    })
    const byAmount = constructSortFn({
      resolveDataValue: (value: { amount?: number } | null) => value?.amount,
      sort: (a: number | undefined, b: number | undefined) =>
        (a ?? 0) - (b ?? 0),
    })
    const byRow = constructSortFn({
      sort: (a: string, b: string, rowA, rowB) =>
        a.localeCompare(b) || rowB.index - rowA.index,
    })
    const cases: [DataTableColumnDef<Item>["sortFn"], unknown[]][] = [
      [byLength, ["ccc", "a", "bb", "dd", "e"]],
      // `null` and `4` resolve to nothing too, but only `undefined` is a gap.
      [byAmount, [{ amount: 4 }, null, { amount: -1 }, undefined, 4, {}]],
      [byRow, ["b", "a", "b"]],
      [
        (a, b, id) =>
          a.getValue<string>(id).length - b.getValue<string>(id).length,
        ["ccc", "a", "bb"],
      ],
    ]
    for (const [sortFn, values] of cases) {
      for (const desc of [false, true]) {
        const { result, unmount } = twoTables({
          data: rowsOf(values),
          columns: [{ accessorKey: "value", sortFn }],
          state: { sorting: [{ id: "value", desc }] },
        })
        expectSame(result.current)
        unmount()
      }
    }
  })

  // A column's order is kept while it stays sorted, so each step here starts
  // from the one before it. TanStack sorts from the start every time.
  it("stays right through a chain of sorts and changes", () => {
    const { result, rerender } = twoTables({
      data: rowsOf([2, undefined, -3, 0, 2.5, 9], 40),
      columns: [{ accessorKey: "value" }, { accessorKey: "team" }],
      getRowId: row => row.id,
    })
    const by = (...sorting: [string, boolean][]) => ({
      state: { sorting: sorting.map(([id, desc]) => ({ id, desc })) },
    })
    // With a new sort: neither table sorts again for new columns alone.
    const value = (settings: Partial<DataTableColumnDef<Item>>) => ({
      ...by(["value", true]),
      columns: [
        { accessorKey: "value", ...settings },
        { accessorKey: "team" },
      ] as DataTableColumnDef<Item>[],
    })
    const edit = (change: (data: Item[]) => Item[]) => ({
      data: change([...optionsOf(result.current).data]),
    })
    // Each shares one half with the function used in the step before it.
    const byDistanceFromTwo = constructSortFn({
      sort: (a: number, b: number) => Math.abs(a - 2) - Math.abs(b - 2),
    })
    const byLastLetter = constructSortFn({
      ...sortFn_text,
      resolveDataValue: (value: unknown) => String(value).slice(-1),
    })
    const steps: [string, () => Partial<Options>][] = [
      ["a sort", () => by(["value", false])],
      ["the other direction", () => by(["value", true])],
      ["a second column", () => by(["value", true], ["team", false])],
      ["the other one first", () => by(["team", true], ["value", false])],
      [
        "an edit in a column that is not sorted",
        () => edit(data => data.with(3, { ...data[3], subRows: [] })),
      ],
      [
        "an edit in a sorted column",
        () => edit(data => data.with(3, { ...data[3], value: 1 })),
      ],
      [
        "a value cleared",
        () => edit(data => data.with(0, { ...data[0], value: undefined })),
      ],
      ["rows moved", () => edit(data => data.reverse())],
      [
        "a row at the end",
        () => edit(data => [...data, { id: "new", value: 2, team: "b" }]),
      ],
      ["a row deleted", () => edit(data => data.toSpliced(5, 1))],
      ["one column again", () => by(["value", false])],
      ["gaps first", () => value({ sortUndefined: "first" })],
      ["gaps last", () => value({ sortUndefined: "last" })],
      ["gaps last, the other direction", () => by(["value", true])],
      ["gaps as the lowest", () => value({ sortUndefined: -1 })],
      ["turned around", () => value({ invertSorting: true })],
      ["another comparison", () => value({ sortFn: byDistanceFromTwo })],
      ["as text", () => value({ sortFn: "text" })],
      [
        "as text, gaps compared too",
        () => ({
          ...value({ sortFn: "text", sortUndefined: false }),
          ...by(["value", false]),
        }),
      ],
      [
        "as text, other text",
        () => value({ sortFn: byLastLetter, sortUndefined: false }),
      ],
      [
        "other values",
        () => ({
          ...edit(data => [...data]),
          columns: [
            { id: "value", accessorFn: row => row.id },
            { accessorKey: "team" },
          ],
        }),
      ],
      ["no sort", () => by()],
      ["a sort again", () => by(["team", false])],
      ["no rows", () => ({ data: [] })],
    ]
    for (const [name, next] of steps) {
      rerender({ ...optionsOf(result.current), ...next() })
      expect(picture(result.current.ours), name).toEqual(
        picture(result.current.theirs),
      )
    }
  })

  it("sorts a column once, until one of its values changes", () => {
    let compared = 0
    const amounts = constructSortFn({
      sort: (a: number, b: number) => {
        compared++
        return a - b
      },
    })
    const { result, rerender } = renderHook(
      (options: Options) =>
        useTable<DataTableFeatures, Item>({ features, ...options }),
      {
        initialProps: {
          data: rowsOf([3, 1, 2], 30),
          columns: [
            { accessorKey: "value", sortFn: amounts },
            { accessorKey: "team" },
          ],
          state: { sorting: [{ id: "value", desc: false }] },
        } as Options,
      },
    )
    /** How often two values were compared for the rows after `next`. */
    const comparedAfter = (next: Partial<Options>) => {
      compared = 0
      const { features: _, ...options } = result.current.options
      rerender({ ...(options as Options), ...next })
      result.current.getSortedRowModel()
      return compared
    }
    const { data } = result.current.options
    expect(comparedAfter({})).toBeGreaterThan(0)
    const again = [
      { state: { sorting: [{ id: "value", desc: true }] } },
      {
        state: {
          sorting: [
            { id: "team", desc: false },
            { id: "value", desc: true },
          ],
        },
      },
      { data: data.with(4, { ...data[4], team: "z" }) },
    ]
    for (const next of again) expect(comparedAfter(next)).toBe(0)
    expect(
      comparedAfter({ data: data.with(4, { ...data[4], value: 7 }) }),
    ).toBeGreaterThan(0)
  })

  it("sorts sub-rows, groups and filtered rows as TanStack does", () => {
    const data = rowsOf(["b", "a", "c"], 30)
    const columns: DataTableColumnDef<Item>[] = [
      { accessorKey: "value" },
      { accessorKey: "team", filterFn: "extended" },
    ]
    const sorting = [{ id: "value", desc: true }]
    const cases: Partial<Options>[] = [
      {
        data: data.map(row => ({
          ...row,
          subRows: rowsOf(["y", "x", "z"], 4).map(sub => ({
            ...sub,
            id: `${row.id}-${sub.id}`,
          })),
        })),
        getSubRows: row => row.subRows,
        state: { sorting, expanded: true },
      },
      { state: { sorting, grouping: ["team"], expanded: true } },
      { state: { sorting, globalFilter: "a" } },
      { manualSorting: true, state: { sorting } },
      { data: [], state: { sorting } },
    ]
    for (const options of cases) {
      const { result, unmount } = twoTables({ data, columns, ...options })
      expectSame(result.current)
      unmount()
    }
  })
})

/** The options the tables were last given. */
const optionsOf = ({ ours }: Tables): Options => {
  const { features: _, ...options } = ours.options
  return options as Options
}

describe("filtered rows", () => {
  const columns: Options["columns"] = [
    { accessorKey: "value" },
    { accessorKey: "team", filterFn: "extended" },
  ]
  const answers = ({ ours, theirs }: Tables) =>
    [ours, theirs].map(table => ({
      rows: table.getFilteredRowModel().rows.map(row => row.id),
      flat: table.getFilteredRowModel().flatRows.map(row => row.id),
      byId: Object.keys(table.getFilteredRowModel().rowsById),
      notes: table
        .getCoreRowModel()
        .flatRows.map(row => [row.columnFilters, row.columnFiltersMeta]),
    }))

  it("gives TanStack's rows and notes, with filters coming and going", () => {
    const data = rowsOf(["ada", "bob", "abe"])
    data[1].subRows = [{ id: "sub", value: "ada", team: "a" }]
    const base = { data, columns, getSubRows: (row: Item) => row.subRows }
    const byTeam = [{ id: "team", value: "a" }]
    const { result, rerender } = twoTables(base)
    const steps: Options["state"][] = [
      {},
      { columnFilters: byTeam },
      { columnFilters: byTeam, globalFilter: "ab" },
      { columnFilters: [], globalFilter: "ab" },
      { columnFilters: [], globalFilter: "" },
      { columnFilters: [], globalFilter: null },
      { columnFilters: [], globalFilter: 0 },
      { columnFilters: [] },
    ]
    for (const state of steps) {
      rerender({ ...base, state })
      const [ours, theirs] = answers(result.current)
      expect(ours).toEqual(theirs)
    }
  })

  it("counts only the matching rows when the same filter comes back", () => {
    const data = [
      { id: "soap", value: 1, team: "soap" },
      { id: "book", value: 100, team: "book" },
    ]
    const base = { data, columns, globalFilterFn: "extended" as const }
    const { result, rerender } = twoTables(base)
    // The same array each time, as when the state is put back.
    const byTeam = [{ id: "team", value: "soap" }]
    const filters: Options["state"][] = [
      { columnFilters: [], globalFilter: "soap" },
      { columnFilters: byTeam, globalFilter: "" },
    ]
    for (const filter of filters) {
      const none = { columnFilters: [], globalFilter: "" }
      for (const state of [filter, none, filter]) {
        rerender({ ...base, state })
        const [ours, theirs] = [result.current.ours, result.current.theirs].map(
          table => ({
            rows: table.getFilteredRowModel().rows.length,
            range: table.getColumn("value")!.getFacetedMinMaxValues(),
            counts: table.getColumn("value")!.getFacetedUniqueValues(),
          }),
        )
        expect(ours).toEqual(theirs)
        expect(ours.range).toEqual(state === none ? [1, 100] : [1, 1])
      }
    }
  })

  it("makes nothing per row while there is no filter", () => {
    const { result } = twoTables({ data: rowsOf(["a", "b"]), columns })
    const { ours } = result.current
    expect(ours.getFilteredRowModel()).toBe(ours.getCoreRowModel())
    const [first, second] = ours.getCoreRowModel().rows
    expect(first.columnFilters).toBe(second.columnFilters)
    expect(first.columnFiltersMeta).toBe(second.columnFiltersMeta)
  })
})

describe("filtered rows and pages", () => {
  it("goes back to the first page when a filter comes or goes", async () => {
    const { result } = renderHook(() =>
      useTable<DataTableFeatures, Item>({
        // Without sorting, which resets the page as well.
        features: tableFeatures({
          ...coreFeatures,
          ...filteringFeatures,
          ...paginationFeatures,
        }) as unknown as DataTableFeatures,
        globalFilterFn: "extended",
        columns: COLUMNS,
        data: DATA,
      }),
    )
    for (const search of ["a", ""]) {
      result.current.getRowModel()
      act(() => result.current.setPageIndex(1))
      act(() => result.current.setGlobalFilter(search))
      result.current.getRowModel()
      await act(async () => {})
      expect(result.current.state.pagination.pageIndex).toBe(0)
    }
  })
})

describe("core rows", () => {
  const columns: DataTableColumnDef<Item>[] = [
    { accessorKey: "value" },
    { accessorKey: "team" },
  ]
  const start = (options?: Partial<Options>) => {
    const tables = twoTables({
      data: rowsOf(["b", "a", "c"], 20),
      columns,
      getRowId: row => row.id,
      initialState: { sorting: [{ id: "value", desc: false }] },
      ...options,
    })
    // Read every value, so a row kept by mistake shows an old one.
    expectSame(tables.result.current)
    const before = tables.result.current.ours.getCoreRowModel().rows
    /** Set new options, compare, and list the rows that were made again. */
    const change = (next: Partial<Options>) => {
      tables.rerender({ ...optionsOf(tables.result.current), ...next })
      expectSame(tables.result.current)
      return tables.result.current.ours
        .getCoreRowModel()
        .rows.flatMap((row, i) => (row === before[i] ? [] : [i]))
    }
    return { ...tables, change, data: optionsOf(tables.result.current).data }
  }
  const edited = (data: Item[], ...at: number[]) =>
    data.map((row, i) => (at.includes(i) ? { ...row, value: `new ${i}` } : row))
  const all = Array.from({ length: 20 }, (_, i) => i)

  it("makes only the edited rows again", () => {
    const { change, data } = start()
    expect(change({ data: edited(data, 3) })).toEqual([3])
    expect(change({ data: edited(data, 3, 0, 19) })).toEqual([0, 3, 19])
  })

  it("keeps them when the id function is written inline", () => {
    const { change, data } = start()
    expect(change({ data: edited(data, 3), getRowId: row => row.id })).toEqual([
      3,
    ])
  })

  it("adds rows at the end without touching the others", () => {
    const { change, data } = start({ getRowId: undefined })
    const more = rowsOf(["z", "y"], 3).map(row => ({
      ...row,
      id: `m${row.id}`,
    }))
    expect(change({ data: [...edited(data, 5), ...more] })).toEqual([
      5, 20, 21, 22,
    ])
  })

  it("makes every row again when it has to", () => {
    const cases: [string, (data: Item[]) => Partial<Options>][] = [
      ["a row added on top", data => ({ data: [{ id: "x" }, ...data] })],
      ["a row deleted", data => ({ data: data.slice(1) })],
      ["the last row deleted", data => ({ data: data.slice(0, -1) })],
      [
        "an edit, with the last row deleted",
        data => ({ data: edited(data, 2).slice(0, -1) }),
      ],
      ["rows moved", data => ({ data: [...data].reverse() })],
      [
        "a new id",
        data => ({
          data: data.map((r, i) => (i === 4 ? { ...r, id: "x" } : r)),
        }),
      ],
      [
        "new columns",
        data => ({
          data: edited(data, 2),
          columns: [
            { id: "value", accessorFn: row => `${String(row.value)}!` },
            { accessorKey: "team" },
          ],
        }),
      ],
      [
        "other ids for the rows that stayed",
        data => ({
          data: edited(data, 2),
          getRowId: (row, i) => (i === 2 ? row.id : `id-${row.id}`),
        }),
      ],
      [
        "sub-rows",
        data => ({ data: edited(data, 2), getSubRows: row => row.subRows }),
      ],
      ["no rows", () => ({ data: [] })],
    ]
    for (const [name, next] of cases) {
      const { change, data, unmount } = start()
      const count = next(data).data!.length
      expect(change(next(data)), name).toEqual(
        Array.from({ length: count }, (_, i) => i),
      )
      unmount()
    }
  })

  it("shows rows that were changed in place and copied", () => {
    const { change, data } = start()
    data[2].value = "changed in place"
    expect(change({ data: [...data] })).toEqual(all)

    // The same, putting a new object into the old array.
    const second = start()
    second.data[2] = { ...second.data[2], value: "put in place" }
    second.data[3] = { ...second.data[3], value: "put in place too" }
    expect(second.change({ data: [...second.data] })).toEqual([2, 3])
  })

  it("resets state as TanStack does: on new data, not at first", async () => {
    const { result, rerender, data } = start({
      initialState: { pagination: { pageIndex: 1, pageSize: 5 } },
    })
    const both = <T>(read: (table: Tables["ours"]) => T) => [
      read(result.current.ours),
      read(result.current.theirs),
    ]
    const settle = () => act(async () => {})
    const page = () => both(table => table.state.pagination.pageIndex)
    const expanded = () => both(table => table.state.expanded)
    const sorted = () => both(table => table.state.sorting.length)
    const use = () =>
      act(() => {
        both(table => {
          table.setPageIndex(1)
          table.setExpanded({ r1: true })
        })
      })
    await settle()
    expect(page()).toEqual([1, 1])

    // A new sort: back to the first page, and nothing else.
    use()
    act(() => {
      both(table => table.setSorting([{ id: "value", desc: true }]))
    })
    expectSame(result.current)
    await settle()
    expect(page()).toEqual([0, 0])
    expect(expanded()).toEqual([{ r1: true }, { r1: true }])

    use()
    rerender({ ...optionsOf(result.current), data: edited(data, 7) })
    expectSame(result.current)
    await settle()
    expect(page()).toEqual([0, 0])
    expect(expanded()).toEqual([{}, {}])
    expect(sorted()).toEqual([1, 1])

    // Sorting stays on new data, unless the table asks for a reset.
    rerender({
      ...optionsOf(result.current),
      data: edited(data, 8),
      autoResetSorting: true,
    })
    expectSame(result.current)
    await settle()
    expect(sorted()).toEqual([0, 0])
  })

  it("goes back to the first page on new data in a table without sorting", async () => {
    const data = rowsOf(["b", "a"], 20)
    const { result, rerender } = renderHook(
      (props: { data: Item[] }) =>
        useTable<DataTableFeatures, Item>({
          features: tableFeatures({
            ...coreFeatures,
            ...paginationFeatures,
          }) as unknown as DataTableFeatures,
          columns,
          ...props,
        }),
      { initialProps: { data } },
    )
    act(() => result.current.setPageIndex(1))
    expect(result.current.getRowModel().rows[0].id).toBe("10")
    rerender({ data: edited(data, 7) })
    result.current.getRowModel()
    await act(async () => {})
    expect(result.current.state.pagination.pageIndex).toBe(0)
  })
})
