import { on } from "svelte/events"
import type { ColumnSizingState } from "@tanstack/svelte-table"

/** Only real widths: someone may have edited the storage by hand. */
function readSizes(key: string): ColumnSizingState {
  let stored: unknown
  try {
    stored = JSON.parse(localStorage.getItem(key) ?? "{}")
  } catch {
    // Not JSON, or the browser blocks storage.
    return {}
  }
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) return {}
  return Object.fromEntries(
    Object.entries(stored).filter(
      ([, size]) =>
        typeof size === "number" && Number.isFinite(size) && size > 0,
    ),
  )
}

/**
 * Column widths that this browser remembers. Other tabs with the same table
 * follow. Give each table its own key, and each person if they share a browser.
 *
 * The widths are read once the page is mounted, so the server's HTML and the
 * first render agree. For a key that changes, give a function.
 *
 * @example
 * const saved = useColumnSizingPersistence("orders-table")
 * // <DataTableRoot bind:columnSizing={saved.columnSizing} …>
 */
export function useColumnSizingPersistence(
  storageKey: string | (() => string),
) {
  const key = $derived(
    typeof storageKey === "function" ? storageKey() : storageKey,
  )
  let sizes = $state.raw<ColumnSizingState>({})

  $effect(() => {
    sizes = readSizes(key)
    return on(window, "storage", event => {
      // `null`: the other tab cleared everything.
      if (event.key === null || event.key === key) sizes = readSizes(key)
    })
  })

  function save(next: ColumnSizingState) {
    sizes = next
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      // Private mode, or no room left: the widths last until the page closes.
    }
  }

  return {
    get columnSizing() {
      return sizes
    },
    set columnSizing(next) {
      save(next)
    },
    resetColumnSizing: () => save({}),
  }
}
