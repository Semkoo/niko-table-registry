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

import { CalendarIcon, XCircle } from "lucide-react"
import * as React from "react"
import { dateParts, toISODate } from "@ui-sdk/react/date"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { formatDate } from "../lib/format"

import { rangeFilterValue } from "../lib/filter-functions"
import type { DataTableColumn } from "../types"
import type { RowData } from "@tanstack/react-table"

/** Same shape as react-day-picker's `DateRange`, which UI SDK does not use. */
type DateRange = { from: Date | undefined; to?: Date | undefined }

/** A `yyyy-MM-dd` string as local midnight (`new Date(iso)` would be UTC). */
function fromISODate(iso: string): Date | undefined {
  const parts = dateParts(iso)
  return parts ? new Date(parts.year, parts.month - 1, parts.day) : undefined
}

type DateSelection = Date[] | DateRange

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
   * Your own trigger element, in place of the default button. Nest it:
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

  const range = getIsDateRange(selectedDates) ? selectedDates : undefined
  const rangeStart = toISODate(range?.from)
  const rangeEnd = toISODate(range?.to)

  return (
    <Popover
      // UI SDK renders popups in place: in a table header or cell the content
      // would take the cell's styles, so it goes to the body.
      container={typeof document === "undefined" ? null : document.body}
    >
      <PopoverTrigger
        render={
          React.isValidElement(children) ? (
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
          )
        }
      />
      <PopoverContent
        // Hold the closed style until unmount, so the content does not flash.
        className="w-auto p-0 data-closed:fill-mode-forwards"
        align="start"
      >
        {multiple ? (
          <Calendar
            captionLayout="dropdown"
            mode="range"
            value={rangeStart && rangeEnd ? [rangeStart, rangeEnd] : null}
            onValueChange={value =>
              onSelect(
                Array.isArray(value) && value.length === 2
                  ? { from: fromISODate(value[0]), to: fromISODate(value[1]) }
                  : undefined,
              )
            }
          />
        ) : (
          <Calendar
            captionLayout="dropdown"
            mode="single"
            deselectable
            value={
              (!getIsDateRange(selectedDates) && toISODate(selectedDates[0])) ||
              null
            }
            onValueChange={value =>
              onSelect(
                typeof value === "string" ? fromISODate(value) : undefined,
              )
            }
          />
        )}
      </PopoverContent>
    </Popover>
  )
}

/**
 * @required displayName is required for auto feature detection
 * @see "feature-detection.ts"
 */

TableDateFilter.displayName = "TableDateFilter"
