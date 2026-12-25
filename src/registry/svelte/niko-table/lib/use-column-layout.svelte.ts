import type { RowData } from "@tanstack/svelte-table"
import type { DataTableInstance } from "../types.js"
import { getCommonPinningStyles, toStyle } from "./styles.js"

export interface ColumnBox {
  /** `undefined`: as wide as its content, or what is left. */
  width: string | undefined
  isPinned: boolean
  /** For the `style` attribute. */
  headerStyle: string | undefined
  cellStyle: string | undefined
}

export interface ColumnLayout {
  /** By id, for the columns shown. */
  readonly columns: ReadonlyMap<string, ColumnBox>
}

/**
 * Where each column goes and how wide it is, worked out once for the table: the
 * header, every body and the skeleton look their column up here.
 */
export function useColumnLayout<TData extends RowData>(
  table: DataTableInstance<TData>,
): ColumnLayout {
  const columns = $derived(
    new Map(
      table.getVisibleLeafColumns().map((column): [string, ColumnBox] => {
        const { size } = column.columnDef
        const width = size ? `${size}px` : undefined
        return [
          column.id,
          {
            width,
            isPinned: !!column.getIsPinned(),
            headerStyle: toStyle({
              width,
              ...getCommonPinningStyles(column, true),
            }),
            cellStyle: toStyle({ width, ...getCommonPinningStyles(column) }),
          },
        ]
      }),
    ),
  )
  return {
    get columns() {
      return columns
    },
  }
}
