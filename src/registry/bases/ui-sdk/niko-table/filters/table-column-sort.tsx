"use client"

/**
 * niko-table — created by Semir N. (Semkoo, https://github.com/Semkoo) with AI assistance.
 *
 * Before reporting anything: please check the changelog first.
 *  - In-repo: ./CHANGELOG.md
 *  - Docs site: https://niko-table.com/changelog
 *
 * Found a bug or have a fix? Open an issue or PR on GitHub so other
 * users (and future LLMs reading this code) benefit:
 * https://github.com/Semkoo/niko-table-registry
 */
import React from "react"
import type { RowData } from "@tanstack/react-table"
import { Check, CircleHelp } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

import { useTableValue } from "../core/data-table-context"
import { SORT_ICONS, SORT_LABELS } from "../config/data-table"
import type { SortIconVariant } from "../config/data-table"
import { FILTER_VARIANTS, TABLE_TOOLTIP_DELAY_MS } from "../lib/constants"
import type { FilterVariant } from "../lib/constants"

import type { DataTableColumn, DataTableInstance } from "../types"
/**
 * Sort options menu items for composition inside TableColumnActions.
 *
 * @example
 * ```tsx
 * <TableColumnActions>
 *   <TableColumnSortOptions column={column} />
 * </TableColumnActions>
 * ```
 */
export function TableColumnSortOptions<TData extends RowData, TValue>({
  column,
  table,
  variant: propVariant,
  withSeparator = true,
}: {
  column: DataTableColumn<TData, TValue>
  /** Shows the sort position when sorting by several columns. */
  table?: DataTableInstance<TData>
  variant?: SortIconVariant
  /** Whether to render a separator before the options. @default true */
  withSeparator?: boolean
}) {
  const sortState = useTableValue(column, c => c.getIsSorted())

  const variant: FilterVariant =
    propVariant || column.columnDef.meta?.variant || FILTER_VARIANTS.TEXT

  const icons = SORT_ICONS[variant] || SORT_ICONS[FILTER_VARIANTS.TEXT]
  const labels = SORT_LABELS[variant] || SORT_LABELS[FILTER_VARIANTS.TEXT]

  const sortIndex = useTableValue(column, c => c.getSortIndex())
  const isMultiSort = (table?.state.sorting.length ?? 0) > 1
  const showSortBadge = isMultiSort && sortIndex !== -1

  /**
   * Use a ref for immediate synchronous access to shift key state.
   * React state updates are batched and async, which can cause race conditions
   * when the dropdown closes - the keyup event might reset state before
   * handleSort reads it. A ref provides synchronous access.
   */
  const isShiftPressedRef = React.useRef(false)
  const [isShiftPressed, setIsShiftPressed] = React.useState(false)

  React.useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Shift") {
        const isDown = e.type === "keydown"
        isShiftPressedRef.current = isDown
        setIsShiftPressed(isDown)
      }
    }
    window.addEventListener("keydown", handleKey, { capture: true })
    window.addEventListener("keyup", handleKey, { capture: true })
    return () => {
      window.removeEventListener("keydown", handleKey, { capture: true })
      window.removeEventListener("keyup", handleKey, { capture: true })
    }
  }, [])

  const handleSort = (
    direction: "asc" | "desc" | false,
    // The click or key press that ran the item (UI SDK's `onSelect`).
    e: Event,
  ) => {
    // The window-level ref carries a held Shift; the event's own flag covers a
    // plain shift-click.
    const isMulti =
      isShiftPressedRef.current ||
      isShiftPressed ||
      ("shiftKey" in e && e.shiftKey === true)

    if (direction === false) {
      column.clearSorting()
    } else {
      const isDesc = direction === "desc"
      const canMultiSort = column.getCanMultiSort()

      /**
       * @see https://tanstack.com/table/v8/docs/guide/sorting#multi-sorting
       * When using toggleSorting explicitly, we must manually pass the multi-sort flag.
       */
      column.toggleSorting(isDesc, canMultiSort ? isMulti : false)
    }
  }

  return (
    <>
      {withSeparator && <DropdownMenuSeparator />}
      <DropdownMenuGroup>
        <DropdownMenuLabel className="flex items-center justify-between text-xs font-normal text-muted-foreground">
          <div className="flex items-center gap-2">
            <span>Column Sort</span>
            {showSortBadge && (
              <Tooltip delay={TABLE_TOOLTIP_DELAY_MS}>
                <TooltipTrigger
                  render={
                    // Out of the tab order: a menu's only stops are its items.
                    <span
                      tabIndex={-1}
                      className="flex size-4 cursor-help items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground"
                    />
                  }
                >
                  {sortIndex + 1}
                </TooltipTrigger>
                <TooltipContent side="right">
                  Sort priority (order in which columns are sorted)
                </TooltipContent>
              </Tooltip>
            )}
          </div>
          <Tooltip delay={TABLE_TOOLTIP_DELAY_MS}>
            <TooltipTrigger
              render={
                <CircleHelp tabIndex={-1} className="size-3.5 cursor-help" />
              }
            />
            <TooltipContent side="right">
              TIP: Hold &apos;shift&apos; key to enable multi sort
            </TooltipContent>
          </Tooltip>
        </DropdownMenuLabel>
        <DropdownMenuItem
          onSelect={e => handleSort("asc", e)}
          className={cn(
            "flex items-center",
            sortState === "asc" && "bg-accent text-accent-foreground",
          )}
        >
          <icons.asc className="mr-2 size-4 text-muted-foreground/70" />
          <span className="flex-1">{labels.asc}</span>
          {sortState === "asc" && <Check className="ml-2 size-4" />}
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={e => handleSort("desc", e)}
          className={cn(
            "flex items-center",
            sortState === "desc" && "bg-accent text-accent-foreground",
          )}
        >
          <icons.desc className="mr-2 size-4 text-muted-foreground/70" />
          <span className="flex-1">{labels.desc}</span>
          {sortState === "desc" && <Check className="ml-2 size-4" />}
        </DropdownMenuItem>
        {sortState && (
          <DropdownMenuItem onSelect={() => column.clearSorting()}>
            <icons.unsorted className="mr-2 size-4 text-muted-foreground/70" />
            Clear Sort
          </DropdownMenuItem>
        )}
      </DropdownMenuGroup>
    </>
  )
}

/**
 * Standalone dropdown menu for sorting.
 *
 * For composition inside TableColumnActions, use TableColumnSortOptions instead.
 *
 * @example
 * ```tsx
 * // Standalone
 * <TableColumnSortMenu column={column} table={table} />
 *
 * // Composed
 * <TableColumnActions>
 *   <TableColumnSortOptions column={column} />
 * </TableColumnActions>
 * ```
 */
export function TableColumnSortMenu<TData extends RowData, TValue>({
  column,
  table,
  variant: propVariant,
  className,
}: {
  column: DataTableColumn<TData, TValue>
  /** Shows the sort position when sorting by several columns. */
  table?: DataTableInstance<TData>
  variant?: SortIconVariant
  className?: string
}) {
  const canSort = useTableValue(column, c => c.getCanSort())
  const sortState = useTableValue(column, c => c.getIsSorted())
  const sortIndex = useTableValue(column, c => c.getSortIndex())

  const variant: FilterVariant =
    propVariant || column.columnDef.meta?.variant || FILTER_VARIANTS.TEXT

  const icons = SORT_ICONS[variant] || SORT_ICONS[FILTER_VARIANTS.TEXT]

  if (!canSort) return null

  const SortIcon =
    sortState === "asc"
      ? icons.asc
      : sortState === "desc"
        ? icons.desc
        : icons.unsorted

  const isMultiSort = (table?.state.sorting.length ?? 0) > 1
  const showSortBadge = isMultiSort && sortIndex !== -1

  return (
    <DropdownMenu
      // UI SDK renders popups in place: in a table header or cell the
      // content would take the cell's styles, so it goes to the body.
      container={typeof document === "undefined" ? null : document.body}
    >
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "size-7 transition-opacity dark:text-muted-foreground",
              sortState && "text-primary",
              className,
            )}
          />
        }
      >
        <div className="relative flex items-center justify-center">
          <SortIcon className="size-4" />
          {showSortBadge && (
            <span className="absolute -top-1 -right-2 flex size-3 items-center justify-center rounded-full bg-primary text-[9px] text-primary-foreground">
              {sortIndex + 1}
            </span>
          )}
        </div>
        <span className="sr-only">Sort column</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <TableColumnSortOptions
          column={column}
          table={table}
          variant={variant}
          withSeparator={false}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

TableColumnSortOptions.displayName = "TableColumnSortOptions"
TableColumnSortMenu.displayName = "TableColumnSortMenu"
