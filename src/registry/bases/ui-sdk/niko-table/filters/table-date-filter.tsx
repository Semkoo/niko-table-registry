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

import { CalendarIcon, Check, XCircle } from "lucide-react"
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
import { cn } from "@/lib/utils"
import { useTableValue } from "../core/data-table-context"
import { formatDate } from "../lib/format"

import { isDateChoice, rangeFilterValue } from "../lib/filter-functions"
import { getFilterButtonClass } from "../lib/styles"
import type { DataTableColumn, Option } from "../types"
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

/** A filter value without the extra choices. */
const datesOf = (value: unknown) =>
  parseColumnFilterValue(value).filter(item => !isDateChoice(item))

export interface TableDateFilterProps<TData extends RowData> {
  column: DataTableColumn<TData, unknown>
  title?: string
  multiple?: boolean
  /**
   * Extra choices beside the calendar, for rows a day cannot find, such as
   * `{ label: "To be announced", value: "tba" }`. A choice finds rows whose
   * cell is that text; the value `"empty"` finds rows with no date. With one
   * picked, the filter value is the dates and then the choices:
   * `[from, to, "tba"]`. A value must not read as a date.
   */
  options?: Option[]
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
  options,
  children,
}: TableDateFilterProps<TData>) {
  const columnFilterValue = rangeFilterValue(
    useTableValue(column, c => c.getFilterValue()),
  )
  const picked = parseColumnFilterValue(columnFilterValue).filter(isDateChoice)
  const pickedOptions = options?.filter(o => picked.includes(o.value)) ?? []

  const dates = datesOf(columnFilterValue).map(parseAsDate)
  const selectedDates: DateSelection = multiple
    ? { from: dates[0], to: dates[1] }
    : dates[0]
      ? [dates[0]]
      : []

  const setDates = (range: (number | undefined)[]) => {
    const next = [...(range.some(Boolean) ? range : []), ...picked]
    column.setFilterValue(next.length > 0 ? next : undefined)
  }

  const onSelect = (date: Date | DateRange | undefined) => {
    if (!date) return setDates([])

    if (multiple && !("getTime" in date)) {
      setDates([date.from?.getTime(), date.to?.getTime()])
    } else if (!multiple && "getTime" in date) {
      column.setFilterValue(date.getTime())
    }
  }

  // With `multiple`, choices add up, next to the dates. Else one thing is on.
  const toggleOption = (value: string) => {
    const others = multiple
      ? [
          ...datesOf(columnFilterValue),
          ...picked.filter(choice => choice !== value),
        ]
      : []
    const next = picked.includes(value) ? others : [...others, value]
    column.setFilterValue(next.length > 0 ? next : undefined)
  }

  const onReset = (event: React.MouseEvent) => {
    event.stopPropagation()
    column.setFilterValue(undefined)
  }

  const hasDates = getIsDateRange(selectedDates)
    ? Boolean(selectedDates.from || selectedDates.to)
    : selectedDates.length > 0
  const hasValue = hasDates || picked.length > 0

  const formatDateRange = (range: DateRange) => {
    if (!range.from && !range.to) return ""
    if (range.from && range.to) {
      return `${formatDate(range.from)} - ${formatDate(range.to)}`
    }
    return formatDate(range.from ?? range.to)
  }

  const valueText = [
    hasDates &&
      (getIsDateRange(selectedDates)
        ? formatDateRange(selectedDates)
        : formatDate(selectedDates[0])),
    ...pickedOptions.map(option => option.label),
  ]
    .filter(Boolean)
    .join(", ")

  const label = (
    <span className="flex items-center gap-2">
      <span>{title}</span>
      {valueText && (
        <>
          <Separator
            orientation="vertical"
            className="mx-0.5 data-[orientation=vertical]:h-4"
          />
          <span>{valueText}</span>
        </>
      )}
    </span>
  )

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
            <Button
              variant="outline"
              size="sm"
              className={getFilterButtonClass(hasValue)}
            >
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
        className="flex w-auto flex-col gap-0 p-0 sm:flex-row data-closed:fill-mode-forwards"
        align="start"
      >
        {options && options.length > 0 && (
          <div
            role="group"
            aria-label={`${title ?? "Date"} choices`}
            className="flex flex-col gap-1 border-b p-2 sm:border-r sm:border-b-0"
          >
            {options.map(option => (
              <Button
                key={option.value}
                variant="ghost"
                size="sm"
                aria-pressed={picked.includes(option.value)}
                onClick={() => toggleOption(option.value)}
                className="justify-start font-normal"
              >
                <Check
                  className={cn(
                    "size-4",
                    !picked.includes(option.value) && "invisible",
                  )}
                />
                {option.label}
              </Button>
            ))}
          </div>
        )}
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
