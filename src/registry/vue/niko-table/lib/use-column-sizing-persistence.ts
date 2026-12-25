import type { MaybeRefOrGetter, Ref } from "vue"
import { useStorage } from "@vueuse/core"
import type { ColumnSizingState } from "@tanstack/vue-table"

/** Only real widths: someone may have edited the storage by hand. */
function readSizes(raw: string): ColumnSizingState {
  let stored: unknown
  try {
    stored = JSON.parse(raw)
  } catch {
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
 * first render agree.
 *
 * @example
 * const { columnSizing, resetColumnSizing } =
 *   useColumnSizingPersistence("orders-table")
 * // <DataTableRoot v-model:column-sizing="columnSizing" …>
 */
export function useColumnSizingPersistence(
  storageKey: MaybeRefOrGetter<string>,
): { columnSizing: Ref<ColumnSizingState>; resetColumnSizing: () => void } {
  const columnSizing = useStorage<ColumnSizingState>(
    storageKey,
    {},
    undefined,
    {
      initOnMounted: true,
      writeDefaults: false,
      // At once: a width saved a moment later is lost by a quick reload.
      flush: "sync",
      serializer: { read: readSizes, write: JSON.stringify },
      // Private mode, or no room left: the widths last until the page closes.
      onError: () => {},
    },
  )
  return {
    columnSizing,
    resetColumnSizing: () => {
      columnSizing.value = {}
    },
  }
}
