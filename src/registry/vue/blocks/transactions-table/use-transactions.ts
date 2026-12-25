import { computed, ref, shallowRef, watch } from "vue"
import { refDebounced } from "@vueuse/core"
import {
  fetchTransactions,
  PAGE_SIZE,
  queryTransactions,
  type TransactionPage,
  type TransactionQuery,
} from "./transactions-data"

type Filters = Pick<TransactionQuery, "search" | "category" | "type">

const SEARCH_DEBOUNCE_MS = 300

/**
 * The transactions that match the filters, a page at a time. Swap
 * `queryTransactions` and `fetchTransactions` for calls to your server.
 */
export function useTransactions(filters: () => Filters) {
  // As text, so the same filters in a new object ask for nothing.
  const query = computed(() => JSON.stringify(filters()))
  const settledQuery = refDebounced(query, SEARCH_DEBOUNCE_MS)
  /** The filters that the rows on screen answer. */
  let shownQuery = query.value

  const ask = (query: string, cursor: number): TransactionQuery => ({
    ...(JSON.parse(query) as Filters),
    cursor,
    limit: PAGE_SIZE,
  })

  const page = shallowRef(queryTransactions(ask(shownQuery, 0)))
  const rows = shallowRef(page.value.rows)
  const loading = ref<"more" | "filters">()
  const hasFailed = ref(false)

  let request = 0
  async function load(
    what: "more" | "filters",
    wanted: TransactionQuery,
    show: (next: TransactionPage) => void,
  ) {
    const id = ++request
    loading.value = what
    hasFailed.value = false
    try {
      const next = await fetchTransactions(wanted)
      // An answer to an older question comes too late.
      if (id !== request) return
      page.value = next
      show(next)
    } catch {
      if (id === request) hasFailed.value = true
    } finally {
      if (id === request) loading.value = undefined
    }
  }

  function loadFilters(wanted: string) {
    load("filters", ask(wanted, 0), next => {
      shownQuery = wanted
      rows.value = next.rows
    })
  }

  function loadMore() {
    const { nextCursor } = page.value
    // One at a time: the end of the list can be near more than once.
    if (loading.value) return
    // The filters failed: ask again, and not for more rows of the old ones.
    if (settledQuery.value !== shownQuery)
      return loadFilters(settledQuery.value)
    if (nextCursor === null) return
    load("more", ask(shownQuery, nextCursor), next => {
      rows.value = [...rows.value, ...next.rows]
    })
  }

  watch(settledQuery, wanted => {
    if (wanted === shownQuery) {
      // Back to what is on screen: forget the request on its way.
      request++
      loading.value = undefined
      hasFailed.value = false
      return
    }
    loadFilters(wanted)
  })

  return { page, rows, loading, hasFailed, loadMore }
}
