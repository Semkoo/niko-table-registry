/**
 * The table's state, kept in a query such as `useUrlQuery()`. Bind each part:
 * `bind:sorting={sorting.current}`. What is as it started is not in the
 * address, and what is not valid in it counts as not there.
 */
import { untrack } from "svelte"
import type {
  ColumnFilter,
  ColumnFiltersState,
  ColumnPinningState,
  ColumnSort,
  ColumnVisibilityState,
  PaginationState,
  SortingState,
} from "@tanstack/svelte-table"
import {
  FILTER_OPERATORS,
  FILTER_VARIANTS,
  JOIN_OPERATORS,
} from "#lib/components/niko-table/lib/constants.js"
import {
  getSearchText,
  normalizeFiltersFromUrl,
  withSearchText,
} from "#lib/components/niko-table/lib/data-table.js"
import type { GlobalFilter } from "#lib/components/niko-table/types.js"

/** The ones `DataTablePagination` offers. */
const PAGE_SIZES = [10, 25, 50, 100]
const DEFAULT_PAGE_SIZE = 10

/** A part of the state, and the params that hold it. */
type Part<T> = {
  names: string[]
  /** From the texts of `names`, `""` for one that is not there. */
  read: (...texts: string[]) => T
  /** The other way. An empty text takes the name out of the address. */
  format: (value: T) => string[]
  startsAtFirstPage?: boolean
}

export function useUrlTableState(
  query: { current: string },
  /** The columns there are: a filter or sort on another one is left out. */
  columnIds: readonly string[],
  /** Before each name in the address, for a second table on the page. */
  prefix = "",
) {
  function use<T>({ names, read, format, startsAtFirstPage }: Part<T>) {
    const key = $derived(JSON.stringify(textsOf(query.current, names, prefix)))
    // The value itself, while the address still says the same: a copy made from
    // the text would look like a change, and take the focus out of a filter.
    let last = $state.raw<{ key: string; value: T }>()
    const current = $derived(
      last?.key === key ? last.value : read(...(JSON.parse(key) as string[])),
    )
    function set(value: T) {
      const params = new URLSearchParams(query.current)
      const texts = format(value)
      names.forEach((name, i) => {
        if (texts[i]) params.set(prefix + name, texts[i])
        else params.delete(prefix + name)
      })
      if (startsAtFirstPage && JSON.stringify(texts) !== key)
        params.delete(`${prefix}page`)
      query.current = params.toString()
      last = { key, value }
    }
    return {
      get current() {
        return current
      },
      set current(value) {
        // The table may set it in an effect, which must not wait for it.
        untrack(() => set(value))
      },
    }
  }

  const parts = partsFor(columnIds)
  return {
    pagination: use(parts.pagination),
    sorting: use(parts.sorting),
    columnFilters: use(parts.columnFilters),
    globalFilter: use(parts.globalFilter),
    columnVisibility: use(parts.columnVisibility),
    columnPinning: use(parts.columnPinning),
  }
}

/** The state in an address, for a server that makes the rows of a link. */
export function readUrlTableState(
  /** Such as `url.search`. */
  search: string,
  columnIds: readonly string[],
  prefix = "",
) {
  const parts = partsFor(columnIds)
  const read = <T>(part: Part<T>) =>
    part.read(...textsOf(search, part.names, prefix))
  return {
    pagination: read(parts.pagination),
    sorting: read(parts.sorting),
    columnFilters: read(parts.columnFilters),
    globalFilter: read(parts.globalFilter),
    columnVisibility: read(parts.columnVisibility),
    columnPinning: read(parts.columnPinning),
  }
}

function textsOf(search: string, names: string[], prefix: string) {
  const params = new URLSearchParams(search)
  return names.map(name => params.get(prefix + name) ?? "")
}

function partsFor(columnIds: readonly string[]) {
  const isKnown = (id: unknown): id is string =>
    typeof id === "string" && columnIds.includes(id)

  const isSort = (value: unknown): value is ColumnSort =>
    isRecord(value) && isKnown(value.id) && typeof value.desc === "boolean"

  /** A rule of the filter menu, with nothing else in it. */
  const readRule = (rule: unknown) => {
    if (!isRecord(rule) || !isKnown(rule.id)) return []
    const { id, operator, value = "", variant, joinOperator } = rule
    if (!isOneOf(FILTER_OPERATORS, operator) || !isPlainValue(value)) return []
    return [
      {
        id,
        operator,
        // As the menu writes it: text, or a list of texts.
        value: Array.isArray(value)
          ? value.map(v => String(v ?? ""))
          : String(value),
        ...(isOneOf(FILTER_VARIANTS, variant) && { variant }),
        ...(isOneOf(JOIN_OPERATORS, joinOperator) && { joinOperator }),
      },
    ]
  }

  const readFilter = (filter: unknown): ColumnFilter[] => {
    if (!isRecord(filter) || !isKnown(filter.id)) return []
    const { id, value } = filter
    if (isPlainValue(value)) return [{ id, value }]
    return normalizeFiltersFromUrl(readRule(value))
      .filter(rule => rule.id === id)
      .map(rule => ({ id, value: rule }))
  }

  const pagination: Part<PaginationState> = {
    names: ["page", "perPage"],
    read: (page = "", size) => ({
      pageIndex: /^\d{1,9}$/.test(page) ? Number(page) : 0,
      pageSize: PAGE_SIZES.includes(Number(size))
        ? Number(size)
        : DEFAULT_PAGE_SIZE,
    }),
    format: ({ pageIndex, pageSize }) => [
      pageIndex ? String(pageIndex) : "",
      pageSize === DEFAULT_PAGE_SIZE ? "" : String(pageSize),
    ],
  }

  const sorting: Part<SortingState> = {
    names: ["sort"],
    read: text => oncePerColumn(listOf(parse(text)).filter(isSort)),
    format: value => [toText(value)],
    startsAtFirstPage: true,
  }

  const columnFilters: Part<ColumnFiltersState> = {
    names: ["filters"],
    read: text => oncePerColumn(listOf(parse(text)).flatMap(readFilter)),
    format: value => [toText(value)],
    startsAtFirstPage: true,
  }

  /** The search text, and the filter menu's rules while they have an "or". */
  const globalFilter: Part<GlobalFilter> = {
    names: ["search", "global"],
    read: (search = "", text) => {
      const value = parse(text)
      if (!isRecord(value)) return search
      const filters = normalizeFiltersFromUrl(
        listOf(value.filters).flatMap(readRule),
      )
      const joinOperator = isOneOf(JOIN_OPERATORS, value.joinOperator)
        ? value.joinOperator
        : JOIN_OPERATORS.MIXED
      return filters.length
        ? withSearchText({ filters, joinOperator }, search)
        : search
    },
    format: value => [getSearchText(value), toText(withSearchText(value, ""))],
    startsAtFirstPage: true,
  }

  const columnVisibility: Part<ColumnVisibilityState> = {
    names: ["cols"],
    read: text => {
      const shown = parse(text)
      return Object.fromEntries(
        Object.entries(isRecord(shown) ? shown : {}).filter(
          (entry): entry is [string, boolean] =>
            isKnown(entry[0]) && typeof entry[1] === "boolean",
        ),
      )
    },
    format: value => [
      Object.values(value).includes(false) ? toText(value) : "",
    ],
  }

  const columnPinning: Part<ColumnPinningState> = {
    names: ["pin"],
    read: text => {
      const pinned = parse(text)
      const { start, end } = isRecord(pinned) ? pinned : {}
      const atStart = [...new Set(listOf(start).filter(isKnown))]
      return {
        start: atStart,
        end: [...new Set(listOf(end).filter(isKnown))].filter(
          id => !atStart.includes(id),
        ),
      }
    },
    format: value => [
      value.start?.length || value.end?.length ? JSON.stringify(value) : "",
    ],
  }

  return {
    pagination,
    sorting,
    columnFilters,
    globalFilter,
    columnVisibility,
    columnPinning,
  }
}

// ---- Anyone can type in the address bar: look before use ----

function parse(text = ""): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}
const listOf = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : []
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const isOneOf = <T>(known: Record<string, T>, value: unknown): value is T =>
  (Object.values(known) as unknown[]).includes(value)

const isScalar = (value: unknown) =>
  ["string", "number", "boolean"].includes(typeof value)
/** A value, or a list of them. An open end of a range is `null`. */
const isPlainValue = (value: unknown) =>
  isScalar(value) ||
  (Array.isArray(value) && value.every(v => v === null || isScalar(v)))

/** Svelte stops at a list that names one twice. */
const oncePerColumn = <T extends { id: string }>(list: T[]) =>
  list.filter(({ id }, i) => list.findIndex(other => other.id === id) === i)

/** Without the menu's own ids, which are made again on the way back. */
const toText = (value: unknown) =>
  !value || (Array.isArray(value) && !value.length)
    ? ""
    : JSON.stringify(value, (key, v: unknown) =>
        key === "filterId" ? undefined : v,
      )
