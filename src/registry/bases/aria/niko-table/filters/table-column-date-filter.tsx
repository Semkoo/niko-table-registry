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
import {
  fromDate,
  getLocalTimeZone,
  toCalendarDate,
} from "@internationalized/date"
import { CircleHelp, CalendarIcon, CalendarX2 } from "lucide-react"
import { Header } from "react-aria-components"

import {
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipTrigger } from "@/components/ui/tooltip"
import { Popover, PopoverTrigger } from "@/components/ui/popover"
import { Calendar, RangeCalendar } from "@/components/ui/calendar"
import { Button } from "@/components/ui/button"
import { useTableValue } from "../core/data-table-context"
import { useDerivedColumnTitle } from "../hooks/use-derived-column-title"
import { formatDate } from "../lib/format"
import { cn } from "@/lib/utils"
import { TABLE_TOOLTIP_DELAY_MS } from "../lib/constants"

import { rangeFilterValue } from "../lib/filter-functions"
import type { DataTableColumn } from "../types"
import type { RowData } from "@tanstack/react-table"
/** Same shape as react-day-picker's `DateRange`, which React Aria does not use. */
type DateRange = { from: Date | undefined; to?: Date | undefined }
type DateSelection = Date[] | DateRange

/** A JS `Date` as React Aria's calendar value, in the user's time zone. */
function toCalendarValue(date: Date | undefined) {
  return date ? toCalendarDate(fromDate(date, getLocalTimeZone())) : null
}

/** Keeps typing and arrows in the filter's own controls; Escape still closes. */
function stopMenuKeys(event: React.KeyboardEvent) {
  if (event.key !== "Escape") event.stopPropagation()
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

  const rangeStart = toCalendarValue((selectedDates as DateRange).from)
  const rangeEnd = toCalendarValue((selectedDates as DateRange).to)
  const rangeValue =
    rangeStart && rangeEnd ? { start: rangeStart, end: rangeEnd } : null

  return (
    <>
      {withSeparator && <DropdownMenuSeparator />}
      <DropdownMenuLabel className="flex items-center justify-between text-xs font-normal text-muted-foreground">
        <span>{labelText}</span>
        <TooltipTrigger delay={TABLE_TOOLTIP_DELAY_MS} closeDelay={0}>
          <CircleHelp tabIndex={-1} className="size-3.5 cursor-help" />
          <Tooltip placement="right">
            {tooltipText}
            {derivedTitle && ` - ${derivedTitle}`}
          </Tooltip>
        </TooltipTrigger>
      </DropdownMenuLabel>
      {/* Plain content, not an item: React Aria renders only menu nodes in a
          menu, so it rides in a Header. No DropdownMenuGroup around it: the
          standalone menu below shows these options outside a menu, where a
          group cannot render (a label and a Header can). */}
      <Header
        role="presentation"
        onKeyDown={stopMenuKeys}
        onKeyUp={stopMenuKeys}
        // The menu moves focus to its first item when focus enters it.
        onFocus={event => event.stopPropagation()}
      >
        <div className="px-2 py-2">
          <PopoverTrigger
            isOpen={showValueSelector}
            onOpenChange={setShowValueSelector}
          >
            <Button
              variant="outline"
              size="sm"
              className={cn(
                "w-full justify-start rounded text-left font-normal",
                !columnFilterValue && "text-muted-foreground",
              )}
            >
              <CalendarIcon />
              <span className="truncate">{displayValue}</span>
            </Button>
            <Popover placement="bottom start" className="w-auto p-0">
              {multiple ? (
                <RangeCalendar
                  captionLayout="dropdown"
                  value={rangeValue}
                  onChange={range =>
                    onSelect({
                      from: range.start.toDate(getLocalTimeZone()),
                      to: range.end.toDate(getLocalTimeZone()),
                    })
                  }
                />
              ) : (
                <Calendar
                  captionLayout="dropdown"
                  value={toCalendarValue((selectedDates as Date[])[0])}
                  onChange={date => onSelect(date.toDate(getLocalTimeZone()))}
                />
              )}
            </Popover>
          </PopoverTrigger>
          <Button
            variant="outline"
            size="sm"
            onPress={onReset}
            className="mt-2 w-full"
          >
            Clear
          </Button>
        </div>
      </Header>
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
    <PopoverTrigger>
      <Button
        variant="ghost"
        size="icon"
        className={cn(
          "size-7 transition-opacity dark:text-muted-foreground",
          isFiltered && "text-primary",
          className,
        )}
      >
        {isFiltered ? (
          <CalendarX2 className="size-3.5" />
        ) : (
          <CalendarIcon className="size-3.5" />
        )}
        <span className="sr-only">Filter by date</span>
      </Button>
      <Popover placement="bottom end" className="w-auto p-0">
        <TableColumnDateFilterOptions
          column={column}
          title={title}
          withSeparator={false}
          {...props}
        />
      </Popover>
    </PopoverTrigger>
  )
}

TableColumnDateFilterMenu.displayName = "TableColumnDateFilterMenu"
