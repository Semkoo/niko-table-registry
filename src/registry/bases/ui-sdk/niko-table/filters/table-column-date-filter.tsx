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
import { dateParts, toISODate } from "@ui-sdk/react/date"
import { CircleHelp, CalendarIcon, CalendarX2 } from "lucide-react"

import {
  DropdownMenu,
  DropdownMenuSeparator,
  DropdownMenuGroup,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Calendar } from "@/components/ui/calendar"
import { Button } from "@/components/ui/button"
import { useTableValue } from "../core/data-table-context"
import { useDerivedColumnTitle } from "../hooks/use-derived-column-title"
import { formatDate } from "../lib/format"
import { cn } from "@/lib/utils"
import { TABLE_TOOLTIP_DELAY_MS } from "../lib/constants"

import { rangeFilterValue } from "../lib/filter-functions"
import type { DataTableColumn } from "../types"
import type { RowData } from "@tanstack/react-table"

/** Same shape as react-day-picker's `DateRange`, which UI SDK does not use. */
type DateRange = { from: Date | undefined; to?: Date | undefined }
type DateSelection = Date[] | DateRange

/** A `yyyy-MM-dd` string as local midnight (`new Date(iso)` would be UTC). */
function fromISODate(iso: string): Date | undefined {
  const parts = dateParts(iso)
  return parts ? new Date(parts.year, parts.month - 1, parts.day) : undefined
}

function parseAsDate(timestamp: number | string | undefined): Date | undefined {
  if (!timestamp) return undefined
  const numericTimestamp =
    typeof timestamp === "string" ? Number(timestamp) : timestamp
  const date = new Date(numericTimestamp)
  return !Number.isNaN(date.getTime()) ? date : undefined
}

function parseColumnFilterValue(value: unknown) {
  if (value === null || value === undefined) {
    return []
  }

  if (Array.isArray(value)) {
    return value.map(item => {
      if (typeof item === "number" || typeof item === "string") {
        return item
      }
      return undefined
    })
  }

  if (typeof value === "string" || typeof value === "number") {
    return [value]
  }

  return []
}

/**
 * Date filter options for composing inside TableColumnActions.
 * Renders as button that opens a popover with calendar picker - matches FilterDatePicker from table-filter-menu.
 *
 * @example
 * ```tsx
 * // Inside TableColumnActions
 * <TableColumnActions column={column}>
 *   <TableColumnDateFilterOptions
 *     column={column}
 *     multiple
 *   />
 * </TableColumnActions>
 * ```
 */
export function TableColumnDateFilterOptions<TData extends RowData, TValue>({
  column,
  title,
  multiple = true,
  withSeparator = true,
}: {
  column: DataTableColumn<TData, TValue>
  title?: string
  /** Whether to allow date range selection. Defaults to true. */
  multiple?: boolean
  /** Whether to render a separator before the options. Defaults to true. */
  withSeparator?: boolean
}) {
  const [showValueSelector, setShowValueSelector] = React.useState(false)
  const columnFilterValue = rangeFilterValue(
    useTableValue(column, c => c.getFilterValue()),
  )

  const selectedDates = React.useMemo<DateSelection>(() => {
    if (!columnFilterValue) {
      return multiple ? { from: undefined, to: undefined } : []
    }

    if (multiple) {
      const timestamps = parseColumnFilterValue(columnFilterValue)
      return {
        from: parseAsDate(timestamps[0]),
        to: parseAsDate(timestamps[1]),
      }
    }

    const timestamps = parseColumnFilterValue(columnFilterValue)
    const date = parseAsDate(timestamps[0])
    return date ? [date] : []
  }, [columnFilterValue, multiple])

  const derivedTitle = useDerivedColumnTitle(column, column.id, title)
  const labelText = multiple ? "Date Range Filter" : "Date Filter"
  const tooltipText = multiple
    ? "Select a date range to filter"
    : "Select a date to filter"

  const dateValue = Array.isArray(selectedDates)
    ? selectedDates.filter(Boolean)
    : [selectedDates.from, selectedDates.to].filter(Boolean)

  const displayValue =
    multiple && dateValue.length === 2
      ? `${formatDate(dateValue[0] as Date)} - ${formatDate(dateValue[1] as Date)}`
      : dateValue[0]
        ? formatDate(dateValue[0] as Date)
        : "Pick a date"

  const onSelect = React.useCallback(
    (date: Date | DateRange | undefined) => {
      if (!date) {
        column.setFilterValue(undefined)
        return
      }

      if (multiple && !("getTime" in date)) {
        const from = date.from?.getTime()
        const to = date.to?.getTime()

        if (from && to) {
          column.setFilterValue([from, to])
        } else if (from) {
          column.setFilterValue([from])
        } else {
          column.setFilterValue(undefined)
        }
      } else if (!multiple && "getTime" in date) {
        column.setFilterValue([date.getTime()])
      }
    },
    [column, multiple],
  )

  const onReset = React.useCallback(() => {
    column.setFilterValue(undefined)
  }, [column])

  const rangeStart = toISODate((selectedDates as DateRange).from)
  const rangeEnd = toISODate((selectedDates as DateRange).to)

  return (
    <>
      {withSeparator && <DropdownMenuSeparator />}
      <DropdownMenuGroup>
        <DropdownMenuLabel className="flex items-center justify-between text-xs font-normal text-muted-foreground">
          <span>{labelText}</span>
          <Tooltip delay={TABLE_TOOLTIP_DELAY_MS}>
            <TooltipTrigger
              render={
                <CircleHelp tabIndex={-1} className="size-3.5 cursor-help" />
              }
            />
            <TooltipContent side="right">
              {tooltipText}
              {derivedTitle && ` - ${derivedTitle}`}
            </TooltipContent>
          </Tooltip>
        </DropdownMenuLabel>
        {/* Plain content, not an item. UI SDK's menu runs typeahead and Space on
            every key typed inside it: keep keys in the fields (Escape still
            closes). Tab moves between the fields; past the first or last it
            reaches the menu, which closes. */}
        <div
          onKeyDown={event => {
            if (event.key === "Escape") return
            if (event.key === "Tab") {
              const fields = [
                ...event.currentTarget.querySelectorAll<HTMLElement>(
                  "input, button",
                ),
              ].filter(field => field.tabIndex >= 0)
              const index = fields.indexOf(event.target as HTMLElement)
              if (index === (event.shiftKey ? 0 : fields.length - 1)) return
            }
            event.stopPropagation()
          }}
        >
          <div className="px-2 py-2">
            <Popover
              open={showValueSelector}
              onOpenChange={setShowValueSelector}
              // UI SDK renders popups in place: in a table header or cell the
              // content would take the cell's styles, so it goes to the body.
              container={typeof document === "undefined" ? null : document.body}
            >
              <PopoverTrigger
                render={
                  <Button
                    variant="outline"
                    size="sm"
                    className={cn(
                      "w-full justify-start rounded text-left font-normal",
                      !columnFilterValue && "text-muted-foreground",
                    )}
                  />
                }
              >
                <CalendarIcon />
                <span className="truncate">{displayValue}</span>
              </PopoverTrigger>
              <PopoverContent
                align="start"
                className="w-auto p-0 data-closed:fill-mode-forwards"
              >
                {multiple ? (
                  <Calendar
                    mode="range"
                    captionLayout="dropdown"
                    value={
                      rangeStart && rangeEnd ? [rangeStart, rangeEnd] : null
                    }
                    onValueChange={value =>
                      onSelect(
                        Array.isArray(value) && value.length === 2
                          ? {
                              from: fromISODate(value[0]),
                              to: fromISODate(value[1]),
                            }
                          : undefined,
                      )
                    }
                  />
                ) : (
                  <Calendar
                    mode="single"
                    captionLayout="dropdown"
                    deselectable
                    value={toISODate((selectedDates as Date[])[0]) ?? null}
                    onValueChange={value =>
                      onSelect(
                        typeof value === "string"
                          ? fromISODate(value)
                          : undefined,
                      )
                    }
                  />
                )}
              </PopoverContent>
            </Popover>
            <Button
              variant="outline"
              size="sm"
              onClick={onReset}
              className="mt-2 w-full"
            >
              Clear
            </Button>
          </div>
        </div>
      </DropdownMenuGroup>
    </>
  )
}

TableColumnDateFilterOptions.displayName = "TableColumnDateFilterOptions"

/**
 * Standalone date filter menu for column headers.
 * Shows a filter button that opens a popover with a calendar picker.
 *
 * @example
 * ```tsx
 * // Standalone usage
 * <TableColumnDateFilterMenu
 *   column={column}
 *   multiple
 * />
 * ```
 */
export function TableColumnDateFilterMenu<TData extends RowData, TValue>({
  column,
  title,
  className,
  ...props
}: Omit<
  React.ComponentProps<typeof TableColumnDateFilterOptions>,
  "withSeparator" | "column"
> & {
  column: DataTableColumn<TData, TValue>
  className?: string
}) {
  const isFiltered = useTableValue(column, c => c.getIsFiltered())
  return (
    <Popover
      // UI SDK renders popups in place: in a table header the content would
      // take the cell's styles, so it goes to the body.
      container={typeof document === "undefined" ? null : document.body}
    >
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "size-7 transition-opacity dark:text-muted-foreground",
              isFiltered && "text-primary",
              className,
            )}
          />
        }
      >
        {isFiltered ? (
          <CalendarX2 className="size-3.5" />
        ) : (
          <CalendarIcon className="size-3.5" />
        )}
        <span className="sr-only">Filter by date</span>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-auto p-0 data-closed:fill-mode-forwards"
      >
        {/* A closed menu root, so the options' group, label and separator
            find their menu: UI SDK's menu parts throw outside one. */}
        <DropdownMenu>
          <TableColumnDateFilterOptions
            column={column}
            title={title}
            withSeparator={false}
            {...props}
          />
        </DropdownMenu>
      </PopoverContent>
    </Popover>
  )
}

TableColumnDateFilterMenu.displayName = "TableColumnDateFilterMenu"
