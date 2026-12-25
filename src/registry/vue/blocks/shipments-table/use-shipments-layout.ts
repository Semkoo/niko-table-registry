import { computed } from "vue"
import { useStorage } from "@vueuse/core"
import { useColumnSizingPersistence } from "@/components/niko-table/lib/use-column-sizing-persistence"
import { columns } from "./shipments-columns"

type Layout = {
  pinning: { start: string[]; end: string[] }
  visibility: Record<string, boolean>
}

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
function readLayout(raw: string): Layout {
  let saved: unknown
  try {
    saved = JSON.parse(raw)
  } catch {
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
 */
export function useShipmentsLayout() {
  const { columnSizing, resetColumnSizing } = useColumnSizingPersistence(
    "shipments-table:sizing",
  )
  // `null` until something is changed: then nothing is stored.
  const saved = useStorage<Layout | null>(
    "shipments-table:layout",
    null,
    undefined,
    {
      initOnMounted: true,
      serializer: { read: readLayout, write: JSON.stringify },
      // Private mode, or no room left: it lasts until the page closes.
      onError: () => {},
    },
  )
  const layout = computed(() => saved.value ?? DEFAULT_LAYOUT)

  return {
    columnSizing,
    columnPinning: computed({
      get: () => layout.value.pinning,
      set: pinning => (saved.value = { ...layout.value, pinning }),
    }),
    columnVisibility: computed({
      get: () => layout.value.visibility,
      set: visibility => (saved.value = { ...layout.value, visibility }),
    }),
    resetLayout() {
      resetColumnSizing()
      saved.value = null
    },
  }
}
