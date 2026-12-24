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
import type { RowData } from "@tanstack/react-table"
import { CircleHelp, EyeOff } from "lucide-react"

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
import { TABLE_TOOLTIP_DELAY_MS } from "../lib/constants"

import type { DataTableColumn } from "../types"
/**
 * Dropdown menu item for hiding a column.
 * Use inside a DropdownMenuContent or as a child of TableColumnActions.
 *
 * @example
 * ```tsx
 * // Inside TableColumnActions
 * <TableColumnActions column={column}>
 *   <TableColumnHideOptions column={column} />
 * </TableColumnActions>
 * ```
 */
export function TableColumnHideOptions<TData extends RowData, TValue>({
  column,
  withSeparator = true,
}: {
  column: DataTableColumn<TData, TValue>
  /** Whether to render a separator before the option. Defaults to true. */
  withSeparator?: boolean
}) {
  const canHide = useTableValue(column, c => c.getCanHide())

  if (!canHide) return null

  return (
    <>
      {withSeparator && <DropdownMenuSeparator />}
      <DropdownMenuGroup>
        <DropdownMenuLabel className="flex items-center justify-between text-xs font-normal text-muted-foreground">
          <span>Column Hide</span>
          <Tooltip delay={TABLE_TOOLTIP_DELAY_MS}>
            <TooltipTrigger
              render={
                <CircleHelp tabIndex={-1} className="size-3.5 cursor-help" />
              }
            />
            <TooltipContent side="right">
              Hide this column from view
            </TooltipContent>
          </Tooltip>
        </DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => column.toggleVisibility(false)}>
          <EyeOff className="mr-2 size-4 text-muted-foreground/70" />
          Hide Column
        </DropdownMenuItem>
      </DropdownMenuGroup>
    </>
  )
}

/**
 * Standalone dropdown menu for hiding a column.
 * Shows a hide button that opens a dropdown.
 *
 * @example
 * ```tsx
 * // Standalone usage
 * <TableColumnHideMenu column={column} />
 * ```
 */
export function TableColumnHideMenu<TData extends RowData, TValue>({
  column,
  className,
}: {
  column: DataTableColumn<TData, TValue>
  className?: string
}) {
  const canHide = useTableValue(column, c => c.getCanHide())
  const isVisible = useTableValue(column, c => c.getIsVisible())

  if (!canHide) return null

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
              "size-7 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 dark:text-muted-foreground",
              !isVisible ? "text-primary opacity-100" : "opacity-0",
              className,
            )}
          />
        }
      >
        <EyeOff className="size-4" />
        <span className="sr-only">Hide column</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center justify-between text-xs font-normal text-muted-foreground">
            <span>Column Hide</span>
            <Tooltip delay={TABLE_TOOLTIP_DELAY_MS}>
              <TooltipTrigger
                render={
                  <CircleHelp tabIndex={-1} className="size-3.5 cursor-help" />
                }
              />
              <TooltipContent side="right">
                Hide this column from view
              </TooltipContent>
            </Tooltip>
          </DropdownMenuLabel>
          <DropdownMenuItem onSelect={() => column.toggleVisibility(false)}>
            <EyeOff className="mr-2 size-4 text-muted-foreground/70" />
            Hide Column
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** @deprecated Use `TableColumnHideMenu` instead */
export const TableColumnHide = TableColumnHideMenu

TableColumnHideOptions.displayName = "TableColumnHideOptions"
TableColumnHideMenu.displayName = "TableColumnHideMenu"
