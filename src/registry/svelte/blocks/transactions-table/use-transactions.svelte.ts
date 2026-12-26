import { untrack } from "svelte"
import {
  fetchTransactions,
  PAGE_SIZE,
  queryTransactions,
  type TransactionPage,
  type TransactionQuery,
} from "./transactions-data.js"

type Filters = Pick<TransactionQuery, "search" | "category" | "type">

const SEARCH_DEBOUNCE_MS = 300

/**
 * The transactions that match the filters, a page at a time. Swap
 * `queryTransactions` and `fetchTransactions` for calls to your server.
 */
export function useTransactions(filters: () => Filters) {
  // As text, so the same filters in a new object ask for nothing.
  const query = $derived(JSON.stringify(filters()))
  /** The filters once typing stopped. */
  let settledQuery = untrack(() => query)
  /** The filters that the rows on screen answer. */
  let shownQuery = settledQuery

  const ask = (query: string, cursor: number): TransactionQuery => ({
    ...(JSON.parse(query) as Filters),
    cursor,
    limit: PAGE_SIZE,
  })

  const firstPage = queryTransactions(ask(shownQuery, 0))
  let page = $state.raw(firstPage)
  let rows = $state.raw(firstPage.rows)
  let loading = $state<"more" | "filters">()
  let hasFailed = $state(false)

  let request = 0
  async function load(
    what: "more" | "filters",
    wanted: TransactionQuery,
    show: (next: TransactionPage) => void,
  ) {
    const id = ++request
    loading = what
    hasFailed = false
    try {
      const next = await fetchTransactions(wanted)
      // An answer to an older question comes too late.
      if (id !== request) return
      page = next
      show(next)
    } catch {
      if (id === request) hasFailed = true
    } finally {
      if (id === request) loading = undefined
    }
  }

  function loadFilters(wanted: string) {
    load("filters", ask(wanted, 0), next => {
      shownQuery = wanted
      rows = next.rows
    })
  }

  function loadMore() {
    const { nextCursor } = page
    // One at a time: the end of the list can be near more than once.
    if (loading) return
    // The filters failed: ask again, and not for more rows of the old ones.
    if (settledQuery !== shownQuery) return loadFilters(settledQuery)
    if (nextCursor === null) return
    load("more", ask(shownQuery, nextCursor), next => {
      rows = [...rows, ...next.rows]
    })
  }

  function settle(wanted: string) {
    if (wanted === settledQuery) return
    settledQuery = wanted
    if (wanted !== shownQuery) return loadFilters(wanted)
    // Back to what is on screen: forget the request on its way.
    request++
    loading = undefined
    hasFailed = false
  }

  $effect(() => {
    const wanted = query
    const timer = setTimeout(() => settle(wanted), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  })

  return {
    get page() {
      return page
    },
    get rows() {
      return rows
    },
    get loading() {
      return loading
    },
    get hasFailed() {
      return hasFailed
    },
    loadMore,
  }
}
