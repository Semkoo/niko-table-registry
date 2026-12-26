import { getContext, setContext } from "svelte"

/** A menu behind a "…" button, or the one a right-click opens. */
export type RowMenuSurface = "dropdown" | "context"

export interface RowMenuContext {
  readonly row: unknown
  readonly surface: RowMenuSurface
}

// One key for both, so a row of `undefined` is not mistaken for no menu.
const rowMenuKey = Symbol("niko-table-row-menu")

export const setRowMenu = (menu: RowMenuContext) => setContext(rowMenuKey, menu)

function useRowMenu(who: string) {
  const menu = getContext<RowMenuContext | undefined>(rowMenuKey)
  if (!menu) {
    throw new Error(
      `${who} must be used inside a DataTableRowMenuScope: a table's right-click menu, or a "…" menu wrapped in <DataTableRowMenuScope surface="dropdown">.`,
    )
  }
  return menu
}

/**
 * The row a row menu is for, as you gave it to the table. Read `current` where
 * you use it: it follows new data.
 *
 * @example
 * const order = useDataTableRow<Order>()
 * // later: order.current.id
 */
export function useDataTableRow<TData>(): { readonly current: TData } {
  const menu = useRowMenu("useDataTableRow")
  return {
    get current() {
      return menu.row as TData
    },
  }
}

/** Which of the two menus a `RowMenu*` piece is in. */
export function useRowMenuSurface(): { readonly current: RowMenuSurface } {
  const menu = useRowMenu("Row menu pieces (RowMenuItem, RowMenuSub, …)")
  return {
    get current() {
      return menu.surface
    },
  }
}
