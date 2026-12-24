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

/**
 * A dropdown menu component that allows users to toggle the visibility of table columns.
 * It uses a popover to display a list of columns with checkboxes.
 * Users can search for columns and toggle their visibility.
 */

import {
  fromDate,
  getLocalTimeZone,
  toCalendarDate,
} from "@internationalized/date"
import { CalendarIcon, XCircle } from "lucide-react"
import * as React from "react"

import { Button } from "@/components/ui/button"
import { Calendar, RangeCalendar } from "@/components/ui/calendar"
import { Popover, PopoverTrigger } from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { formatDate } from "../lib/format"

import { rangeFilterValue } from "../lib/filter-functions"
import type { DataTableColumn } from "../types"
import type { RowData } from "@tanstack/react-table"
/** Same shape as react-day-picker's `DateRange`. */
type DateRange = { from: Date | undefined; to?: Date | undefined }
type DateSelection = Date[] | DateRange

/** A JS `Date` as React Aria's calendar value, in the user's time zone. */
function toCalendarValue(date: Date | undefined) {
  return date ? toCalendarDate(fromDate(date, getLocalTimeZone())) : null
}

function getIsDateRange(value: DateSelection): value is DateRange {
  return value && typeof value === "object" && !Array.isArray(value)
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

export interface TableDateFilterProps<TData extends RowData> {
  column: DataTableColumn<TData, unknown>
  title?: string
  multiple?: boolean
  /**
   * Your own trigger element, in place of the default button. It must be
   * pressable, such as shadcn's `Button`. Nest it:
   * `<DataTableDateFilter><Button size="icon">…</Button></DataTableDateFilter>`.
   */
  children?: React.ReactNode
}

export function TableDateFilter<TData extends RowData>({
  column,
  title,
  multiple,
  children,
}: TableDateFilterProps<TData>) {
  const columnFilterValue = rangeFilterValue(column.getFilterValue())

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

  const onSelect = React.useCallback(
    (date: Date | DateRange | undefined) => {
      if (!date) {
        column.setFilterValue(undefined)
        return
      }

      if (multiple && !("getTime" in date)) {
        const from = date.from?.getTime()
        const to = date.to?.getTime()
        column.setFilterValue(from || to ? [from, to] : undefined)
      } else if (!multiple && "getTime" in date) {
        column.setFilterValue(date.getTime())
      }
    },
    [column, multiple],
  )

  const onReset = React.useCallback(
    (event: React.MouseEvent) => {
      event.stopPropagation()
      column.setFilterValue(undefined)
    },
    [column],
  )

  const hasValue = React.useMemo(() => {
    if (multiple) {
      if (!getIsDateRange(selectedDates)) return false
      return selectedDates.from || selectedDates.to
    }
    if (!Array.isArray(selectedDates)) return false
    return selectedDates.length > 0
  }, [multiple, selectedDates])

  const formatDateRange = React.useCallback((range: DateRange) => {
    if (!range.from && !range.to) return ""
    if (range.from && range.to) {
      return `${formatDate(range.from)} - ${formatDate(range.to)}`
    }
    return formatDate(range.from ?? range.to)
  }, [])

  const label = React.useMemo(() => {
    if (multiple) {
      if (!getIsDateRange(selectedDates)) return null

      const hasSelectedDates = selectedDates.from || selectedDates.to
      const dateText = hasSelectedDates
        ? formatDateRange(selectedDates)
        : "Select date range"

      return (
        <span className="flex items-center gap-2">
          <span>{title}</span>
          {hasSelectedDates && (
            <>
              <Separator
                orientation="vertical"
                className="mx-0.5 data-[orientation=vertical]:h-4"
              />
              <span>{dateText}</span>
            </>
          )}
        </span>
      )
    }

    if (getIsDateRange(selectedDates)) return null

    const hasSelectedDate = selectedDates.length > 0
    const dateText = hasSelectedDate
      ? formatDate(selectedDates[0])
      : "Select date"

    return (
      <span className="flex items-center gap-2">
        <span>{title}</span>
        {hasSelectedDate && (
          <>
            <Separator
              orientation="vertical"
              className="mx-0.5 data-[orientation=vertical]:h-4"
            />
            <span>{dateText}</span>
          </>
        )}
      </span>
    )
  }, [selectedDates, multiple, formatDateRange, title])

  // React Aria's range calendar shows a range only once both ends are set.
  const rangeStart = getIsDateRange(selectedDates)
    ? toCalendarValue(selectedDates.from)
    : null
  const rangeEnd = getIsDateRange(selectedDates)
    ? toCalendarValue(selectedDates.to)
    : null

  return (
    <PopoverTrigger>
      {React.isValidElement(children) ? (
        children
      ) : (
        <Button variant="outline" size="sm" className="h-8 border-dashed">
          {hasValue ? (
            <div
              role="button"
              aria-label={`Clear ${title} filter`}
              tabIndex={0}
              onClick={onReset}
              onKeyDown={e => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault()
                  // The icon goes away: keep focus on the filter button.
                  e.currentTarget.closest("button")?.focus()
                  onReset(e as unknown as React.MouseEvent)
                }
              }}
              className="rounded-sm opacity-70 transition-opacity hover:opacity-100 focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
            >
              <XCircle className="size-4" />
            </div>
          ) : (
            <CalendarIcon className="size-4" />
          )}
          {label}
        </Button>
      )}
      <Popover className="w-auto p-0" placement="bottom start">
        {multiple ? (
          <RangeCalendar
            captionLayout="dropdown"
            value={
              rangeStart && rangeEnd
                ? { start: rangeStart, end: rangeEnd }
                : null
            }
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
            value={toCalendarValue(
              !getIsDateRange(selectedDates) ? selectedDates[0] : undefined,
            )}
            onChange={date => onSelect(date.toDate(getLocalTimeZone()))}
          />
        )}
      </Popover>
    </PopoverTrigger>
  )
}

/**
 * @required displayName is required for auto feature detection
 * @see "feature-detection.ts"
 */

TableDateFilter.displayName = "TableDateFilter"
