import {
  inject,
  isVNode,
  onBeforeUpdate,
  useSlots,
  type InjectionKey,
  type VNode,
} from "vue"
import type { RowData } from "@tanstack/vue-table"
import DataTableGroupedRows from "../components/DataTableGroupedRows.vue"
import type { DataTableRow } from "../types"

/** A group row. Read it as `group.count`: each one is a getter. */
export interface DataTableGroupRow<TData extends RowData = RowData> {
  /** The grouped row itself. */
  readonly row: DataTableRow<TData>
  /** What the rows under it share. */
  readonly groupValue: unknown
  /** `groupValue` as text, empty for `null` and `undefined`. */
  readonly groupLabel: string
  /** How many rows it holds, in its sub-groups too. */
  readonly count: number
  readonly isExpanded: boolean
  /** Place among the rows shown. */
  readonly displayIndex: number
  toggle: () => void
}

export const groupRowKey: InjectionKey<DataTableGroupRow> = Symbol(
  "niko-table-group-row",
)

/** The group a component inside `DataTableGroupedRows` draws. */
export function useDataTableGroupRow<
  TData extends RowData = RowData,
>(): DataTableGroupRow<TData> {
  const group = inject(groupRowKey, undefined)
  if (!group) {
    throw new Error(
      "useDataTableGroupRow must be used inside <DataTableGroupedRows>. " +
        "Nest your group-row component as its child.",
    )
  }
  return group as unknown as DataTableGroupRow<TData>
}

/** The rows a group holds, not its sub-groups. */
export const countGroupRows = (row: DataTableRow<RowData>): number =>
  row.subRows.reduce(
    (count, sub) => count + (sub.getIsGrouped() ? countGroupRows(sub) : 1),
    0,
  )

/** What a nested `DataTableGroupedRows` asks for. */
export interface GroupedRowsSetup {
  enabledFor?: (row: DataTableRow<RowData>) => boolean
  /** Its slot, if it has one. */
  default?: () => unknown
}

function findGroupedRows(nodes: unknown): GroupedRowsSetup | undefined {
  if (Array.isArray(nodes)) {
    for (const node of nodes) {
      const found = findGroupedRows(node)
      if (found) return found
    }
    return undefined
  }
  if (!isVNode(nodes)) return undefined
  const { type, props, children } = nodes as VNode
  if (type === DataTableGroupedRows) {
    return {
      enabledFor: props?.enabledFor ?? props?.["enabled-for"],
      default: (children as { default?: () => unknown } | null)?.default,
    }
  }
  return findGroupedRows(children)
}

/**
 * For a body: the `DataTableGroupedRows` nested in it. Call what it returns in
 * the template. Looked up and not registered when it mounts, so the first
 * render (and the server's) has it. One search serves all rows of a render.
 */
export function useGroupedRows(): () => GroupedRowsSetup | undefined {
  const slots = useSlots()
  let found: GroupedRowsSetup | undefined
  let isStale = true
  onBeforeUpdate(() => {
    isStale = true
  })
  return () => {
    if (isStale) found = findGroupedRows(slots.default?.())
    isStale = false
    return found
  }
}
