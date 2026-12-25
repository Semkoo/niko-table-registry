import { inject, type ComputedRef, type InjectionKey } from "vue"

/** A menu behind a "…" button, or the one a right-click opens. */
export type RowMenuSurface = "dropdown" | "context"

// One key for both, so a row of `undefined` is not mistaken for no menu.
export const rowMenuKey: InjectionKey<{
  row: ComputedRef<unknown>
  surface: ComputedRef<RowMenuSurface>
}> = Symbol("niko-table-row-menu")

/**
 * The row a row menu is for, as you gave it to the table.
 *
 * @example
 * const order = useDataTableRow<Order>()
 * // in the template: {{ order.id }}, in the script: order.value.id
 */
export function useDataTableRow<TData>(): ComputedRef<TData> {
  const menu = inject(rowMenuKey, undefined)
  if (!menu) {
    throw new Error(
      'useDataTableRow must be used inside a DataTableRowMenuScope: a table\'s right-click menu, or a "…" menu wrapped in <DataTableRowMenuScope surface="dropdown">.',
    )
  }
  return menu.row as ComputedRef<TData>
}

/** Which of the two menus a `RowMenu*` piece is in. */
export function useRowMenuSurface(): ComputedRef<RowMenuSurface> {
  const menu = inject(rowMenuKey, undefined)
  if (!menu) {
    throw new Error(
      'Row menu pieces (RowMenuItem, RowMenuSub, …) must be used inside a DataTableRowMenuScope: a table\'s right-click menu, or a "…" menu wrapped in <DataTableRowMenuScope surface="dropdown">.',
    )
  }
  return menu.surface
}
