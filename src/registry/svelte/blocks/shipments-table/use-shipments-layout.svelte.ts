import { on } from "svelte/events"
import { useColumnSizingPersistence } from "#lib/components/niko-table/hooks/use-column-sizing-persistence.svelte.js"
import { columns } from "./shipments-columns.js"

type Layout = {
  pinning: { start: string[]; end: string[] }
  visibility: Record<string, boolean>
}

const SIZING_KEY = "shipments-table:sizing"
const LAYOUT_KEY = "shipments-table:layout"
/** Tracking ID stays on the left and the row menu on the right. */
const DEFAULT_LAYOUT: Layout = {
  pinning: { start: ["tracking"], end: ["actions"] },
  visibility: {},
}

const columnIds = columns.map(column =>
  "accessorKey" in column ? (column.id ?? column.accessorKey) : column.id,
)
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
/** The ids of real columns, once each, or nothing if it is no list. */
const readIds = (value: unknown): string[] | undefined =>
  Array.isArray(value)
    ? [...new Set(value)].filter(id => columnIds.includes(id))
    : undefined

/** Anyone can edit the storage, so what is wrong or missing is the default. */
function readLayout(): Layout {
  let saved: unknown
  try {
    saved = JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? "{}")
  } catch {
    // Not JSON, or the browser blocks storage.
    return DEFAULT_LAYOUT
  }
  const { pinning, visibility } = isRecord(saved) ? saved : {}
  const pins = isRecord(pinning) ? pinning : {}
  const start = readIds(pins.start) ?? DEFAULT_LAYOUT.pinning.start
  const end = readIds(pins.end) ?? DEFAULT_LAYOUT.pinning.end
  return {
    pinning: { start, end: end.filter(id => !start.includes(id)) },
    // The row menu can never be hidden.
    visibility: Object.fromEntries(
      Object.entries(isRecord(visibility) ? visibility : {}).filter(
        (entry): entry is [string, boolean] =>
          entry[0] !== "actions" &&
          columnIds.includes(entry[0]) &&
          typeof entry[1] === "boolean",
      ),
    ),
  }
}

/**
 * Column widths, pins and hidden columns that this browser remembers. The
 * server and the first render use the defaults, so their HTML agrees.
 *
 * @example
 * const layout = useShipmentsLayout()
 * // <DataTableRoot bind:columnPinning={layout.columnPinning} …>
 */
export function useShipmentsLayout() {
  const sizing = useColumnSizingPersistence(SIZING_KEY)
  let layout = $state.raw(DEFAULT_LAYOUT)

  $effect(() => {
    layout = readLayout()
    return on(window, "storage", event => {
      // `null`: the other tab cleared everything.
      if (event.key === null || event.key === LAYOUT_KEY) layout = readLayout()
    })
  })

  function save(change: Partial<Layout>) {
    layout = { ...layout, ...change }
    try {
      localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout))
    } catch {
      // Private mode, or no room left: it lasts until the page closes.
    }
  }

  return {
    get columnSizing() {
      return sizing.columnSizing
    },
    set columnSizing(columnSizing) {
      sizing.columnSizing = columnSizing
    },
    get columnPinning() {
      return layout.pinning
    },
    set columnPinning(pinning) {
      save({ pinning })
    },
    get columnVisibility() {
      return layout.visibility
    },
    set columnVisibility(visibility) {
      save({ visibility })
    },
    resetLayout() {
      sizing.resetColumnSizing()
      layout = DEFAULT_LAYOUT
      try {
        localStorage.removeItem(LAYOUT_KEY)
      } catch {
        // The browser blocks storage.
      }
    },
  }
}
