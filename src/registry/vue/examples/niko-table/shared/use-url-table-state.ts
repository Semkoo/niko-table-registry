/**
 * The table's state, kept in a query such as `useUrlQuery()`. Bind each part
 * with `v-model`. What is as it started is not in the address, and what is not
 * valid in it counts as not there.
 */
import { computed, shallowRef, type Ref } from "vue"
import type {
  ColumnFilter,
  ColumnFiltersState,
  ColumnPinningState,
  ColumnSort,
  ColumnVisibilityState,
  PaginationState,
  SortingState,
} from "@tanstack/vue-table"
import { FILTER_OPERATORS } from "@/components/niko-table/lib/constants"
import {
  getSearchText,
  normalizeFiltersFromUrl,
  withSearchText,
} from "@/components/niko-table/lib/data-table"
import type { GlobalFilter } from "@/components/niko-table/types"

/** The ones `DataTablePagination` offers. */
const PAGE_SIZES = [10, 25, 50, 100]
const DEFAULT_PAGE_SIZE = 10
const OPERATORS: readonly unknown[] = Object.values(FILTER_OPERATORS)

export function useUrlTableState(
  query: Ref<string>,
  /** The columns there are: a filter or sort on another one is left out. */
  columnIds: readonly string[],
) {
  /**
   * The part of the state in `names`. `format` gives their texts, in the same
   * order; an empty one takes the name out of the address.
   */
  function part<T>(
    names: string[],
    read: (text: string, second: string) => T,
    format: (value: T) => string[],
    startsAtFirstPage = false,
  ) {
    const texts = computed(() => {
      const params = new URLSearchParams(query.value)
      return JSON.stringify(names.map(name => params.get(name) ?? ""))
    })
    // The value itself, while the address still says the same: a copy made from
    // the text would look like a change, and take the focus out of a filter.
    const last = shallowRef<{ texts: string; value: T }>()
    return computed<T>({
      get: () =>
        last.value?.texts === texts.value
          ? last.value.value
          : read(...(JSON.parse(texts.value) as [string, string])),
      set(value) {
        const params = new URLSearchParams(query.value)
        const next = format(value)
        names.forEach((name, i) => {
          if (next[i]) params.set(name, next[i])
          else params.delete(name)
        })
        if (startsAtFirstPage) params.delete("page")
        query.value = params.toString()
        last.value = { texts: texts.value, value }
      },
    })
  }

  const isKnown = (id: unknown): id is string =>
    typeof id === "string" && columnIds.includes(id)

  const isSort = (value: unknown): value is ColumnSort =>
    isRecord(value) && isKnown(value.id) && typeof value.desc === "boolean"

  const isRule = (value: unknown) =>
    isRecord(value) &&
    isKnown(value.id) &&
    OPERATORS.includes(value.operator) &&
    isPlainValue(value.value)

  const isFilter = (value: unknown): value is ColumnFilter =>
    isRecord(value) &&
    isKnown(value.id) &&
    (isRule(value.value) || isPlainValue(value.value))

  const readFilter = ({ id, value }: ColumnFilter): ColumnFilter => ({
    id,
    value: isRule(value) ? normalizeFiltersFromUrl([value])[0] : value,
  })

  return {
    pagination: part<PaginationState>(
      ["page", "perPage"],
      (page, size) => ({
        pageIndex: /^\d{1,9}$/.test(page) ? Number(page) : 0,
        pageSize: PAGE_SIZES.includes(Number(size))
          ? Number(size)
          : DEFAULT_PAGE_SIZE,
      }),
      ({ pageIndex, pageSize }) => [
        pageIndex ? String(pageIndex) : "",
        pageSize === DEFAULT_PAGE_SIZE ? "" : String(pageSize),
      ],
    ),
    sorting: part<SortingState>(
      ["sort"],
      text => listIn(text).filter(isSort),
      value => [toText(value)],
      true,
    ),
    columnFilters: part<ColumnFiltersState>(
      ["filters"],
      text => listIn(text).filter(isFilter).map(readFilter),
      value => [toText(value)],
      true,
    ),
    /** The search text, and the filter menu's rules while they have an "or". */
    globalFilter: part<GlobalFilter>(
      ["search", "global"],
      (search, text) => {
        const rules = parse(text)
        const filters = isRecord(rules)
          ? normalizeFiltersFromUrl(listOf(rules.filters).filter(isRule))
          : []
        return filters.length
          ? withSearchText({ ...(rules as object), filters }, search)
          : search
      },
      value => [getSearchText(value), toText(withSearchText(value, ""))],
      true,
    ),
    columnVisibility: part<ColumnVisibilityState>(
      ["cols"],
      text => {
        const shown = parse(text)
        return Object.fromEntries(
          Object.entries(isRecord(shown) ? shown : {}).filter(
            (entry): entry is [string, boolean] =>
              isKnown(entry[0]) && typeof entry[1] === "boolean",
          ),
        )
      },
      value => [Object.values(value).includes(false) ? toText(value) : ""],
    ),
    columnPinning: part<ColumnPinningState>(
      ["pin"],
      text => {
        const pinned = parse(text)
        const { start, end } = isRecord(pinned) ? pinned : {}
        return {
          start: listOf(start).filter(isKnown),
          end: listOf(end).filter(isKnown),
        }
      },
      value => [
        value.start?.length || value.end?.length ? JSON.stringify(value) : "",
      ],
    ),
  }
}

// ---- Anyone can type in the address bar: look before use ----

function parse(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}
const listOf = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : []
const listIn = (text: string) => listOf(parse(text))
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const isScalar = (value: unknown) =>
  ["string", "number", "boolean"].includes(typeof value)
/** A value, or a list of them. An open end of a range is `null`. */
const isPlainValue = (value: unknown) =>
  isScalar(value) ||
  (Array.isArray(value) && value.every(v => v === null || isScalar(v)))

/** Without the menu's own ids, which are made again on the way back. */
const toText = (value: unknown) =>
  !value || (Array.isArray(value) && !value.length)
    ? ""
    : JSON.stringify(value, (key, v: unknown) =>
        key === "filterId" ? undefined : v,
      )
