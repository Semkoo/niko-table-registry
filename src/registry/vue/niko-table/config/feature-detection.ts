import { isVNode, type VNode } from "vue"

/** What a piece needs the table to turn on. */
export interface FeatureRequirements {
  enableFilters?: boolean
  enablePagination?: boolean
  enableRowSelection?: boolean
  enableSorting?: boolean
  enableMultiSort?: boolean
  enableGrouping?: boolean
  enableExpanding?: boolean
  enableColumnResizing?: boolean
}

declare module "vue" {
  interface ComponentCustomOptions {
    /**
     * Table features this component needs. Set it with `defineOptions` and
     * call `useTableFeature()` in setup, and `DataTableRoot` turns them on.
     */
    tableFeatures?: FeatureRequirements
  }
}

/** A column def as detection reads it; a group holds its children in `columns`. */
type DetectableColumn = {
  header?: unknown
  enableColumnFilter?: boolean
  columns?: ReadonlyArray<DetectableColumn>
}

/** Every column def, groups' children included. */
const flattenColumns = (
  columns: ReadonlyArray<DetectableColumn>,
): DetectableColumn[] =>
  columns.flatMap(column => [column, ...flattenColumns(column.columns ?? [])])

/** Enough of a column for a header function to return its pieces. */
const mockColumn = {
  id: "mock",
  columnDef: { meta: {} },
  getCanSort: () => true,
  getIsSorted: () => false,
  toggleSorting: () => {},
  clearSorting: () => {},
  getCanHide: () => true,
  getIsVisible: () => true,
  toggleVisibility: () => {},
  getCanPin: () => true,
  getIsPinned: () => false,
  pin: () => {},
  getCanGroup: () => true,
  getIsGrouped: () => false,
  toggleGrouping: () => {},
}

/** The result of a slot or header function, or nothing if it needs more. */
function tryCall(fn: unknown, argument: unknown): unknown {
  try {
    return (fn as (argument: unknown) => unknown)(argument)
  } catch {
    return undefined
  }
}

/**
 * The features the pieces in these nodes and column headers declare, so the
 * first render (and the server's) is right. A piece it cannot see here, inside
 * your own component or shown later, turns its feature on when it mounts
 * (`useTableFeature`).
 */
export function detectFeatures(
  nodes: unknown,
  columns: ReadonlyArray<DetectableColumn> = [],
): FeatureRequirements {
  const found: FeatureRequirements = {}

  const visit = (node: unknown) => {
    if (Array.isArray(node)) {
      node.forEach(visit)
      return
    }
    if (!isVNode(node)) return
    const { type, children } = node as VNode
    if (typeof type === "object" && "tableFeatures" in type) {
      Object.assign(found, type.tableFeatures)
    }
    if (Array.isArray(children)) visit(children)
    else if (children && typeof children === "object") {
      for (const slot of Object.values(children)) {
        if (typeof slot === "function") visit(tryCall(slot, {}))
      }
    }
  }

  visit(nodes)
  for (const column of flattenColumns(columns)) {
    if (column.enableColumnFilter) found.enableFilters = true
    if (typeof column.header === "function") {
      visit(tryCall(column.header, { column: mockColumn }))
    }
  }
  return found
}
