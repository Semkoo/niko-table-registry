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
 * Table slider filter component
 * @description A slider filter component for DataTable that allows users to filter numerical data within a specified range. It supports manual configuration of range, min/max values, step size, and unit labels.
 */

import { PlusCircle, XCircle } from "lucide-react"
import * as React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import { useTableValue } from "../core/data-table-context"
import { cleanNumber, getSliderRange } from "../lib/slider-range"
import { cn } from "@/lib/utils"

import { rangeFilterValue, toNumber } from "../lib/filter-functions"
import { getFilterButtonClass } from "../lib/styles"
import type { DataTableColumn } from "../types"
import type { RowData } from "@tanstack/react-table"

// Whether two range bounds are the same. NaN (a filter value that is not a
// number) never equals itself, so it is compared explicitly; otherwise the
// fields would set state on every render. === keeps 0 and -0 equal, so a
// typed "-0" keeps its minus sign.
function sameBound(a: number, b: number) {
  return a === b || (Number.isNaN(a) && Number.isNaN(b))
}

interface Range {
  min: number
  max: number
}

type RangeValue = [number, number]

function getIsValidRange(value: unknown): value is RangeValue {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === "number" &&
    typeof value[1] === "number"
  )
}

function parseValuesAsNumbers(value: unknown): RangeValue | undefined {
  if (
    Array.isArray(value) &&
    value.length === 2 &&
    value.every(
      v => (typeof v === "string" || typeof v === "number") && !Number.isNaN(v),
    )
  ) {
    return [Number(value[0]), Number(value[1])]
  }

  return undefined
}

export interface TableSliderFilterProps<TData extends RowData> {
  column: DataTableColumn<TData, unknown>
  title?: string
  /**
   * Manual range [min, max] (overrides min/max props and column.meta.range)
   */
  range?: RangeValue
  /**
   * Manual minimum value (overrides column.meta.range and faceted values)
   */
  min?: number
  /**
   * Manual maximum value (overrides column.meta.range and faceted values)
   */
  max?: number
  /**
   * Manual step value for the slider
   */
  step?: number
  /**
   * Unit label to display (e.g., "$", "kg", "km")
   */
  unit?: string
  onValueChange?: (value: [number, number] | undefined) => void
}

export function TableSliderFilter<TData extends RowData>({
  column,
  title,
  range: manualRange,
  min: manualMin,
  max: manualMax,
  step: manualStep,
  unit: manualUnit,
  onValueChange,
}: TableSliderFilterProps<TData>) {
  const id = React.useId()

  const columnFilterValue = parseValuesAsNumbers(
    rangeFilterValue(useTableValue(column, c => c.getFilterValue())),
  )

  const defaultRange = column.columnDef.meta?.range
  const unit = manualUnit ?? column.columnDef.meta?.unit
  const label = title ?? column.columnDef.meta?.label ?? column.id
  const description = column.columnDef.meta?.description

  // Capture faceted min/max as scalars so the memo re-runs when filters/data change.
  const facetedMin = useTableValue(column, c => c.getFacetedMinMaxValues()?.[0])
  const facetedMax = useTableValue(column, c => c.getFacetedMinMaxValues()?.[1])

  // Compute range values - memoized to avoid recalculation
  // This is safe because we're not triggering state updates, just reading values
  const { min, max, step } = React.useMemo<Range & { step: number }>(() => {
    let minValue = 0
    let maxValue = 100
    let fromData = false

    // Priority 1: Manual range prop (highest priority)
    if (manualRange && getIsValidRange(manualRange)) {
      minValue = manualRange[0]
      maxValue = manualRange[1]
    }
    // Priority 2: Manual min/max props
    else if (manualMin != null && manualMax != null) {
      minValue = manualMin
      maxValue = manualMax
    }
    // Priority 3: Use explicit range from column metadata
    else if (defaultRange && getIsValidRange(defaultRange)) {
      minValue = defaultRange[0]
      maxValue = defaultRange[1]
    }
    // Priority 4: Get min/max from faceted values
    // This is safe in useMemo as long as we're not calling setFilterValue
    else if (facetedMin != null && facetedMax != null) {
      minValue = Number(facetedMin)
      maxValue = Number(facetedMax)
      fromData = true
    }

    return getSliderRange({
      min: minValue,
      max: maxValue,
      step: manualStep,
      fromData,
    })
  }, [
    defaultRange,
    manualRange,
    manualMin,
    manualMax,
    manualStep,
    facetedMin,
    facetedMax,
  ])

  const range = React.useMemo((): RangeValue => {
    return columnFilterValue ?? [min, max]
  }, [columnFilterValue, min, max])

  // What the Min and Max fields show: the filter's range, or what is being
  // typed (empty, "-", a number below the minimum) until it is a valid value.
  // State rather than a `key` on each input, which remounted the field and
  // dropped focus after every accepted keystroke.
  const [inputs, setInputs] = React.useState(() => ({
    range,
    filtered: !!columnFilterValue,
    text: [String(range[0]), String(range[1])],
  }))
  const filtered = !!columnFilterValue
  const minChanged = !sameBound(inputs.range[0], range[0])
  const maxChanged = !sameBound(inputs.range[1], range[1])
  if (minChanged || maxChanged || inputs.filtered !== filtered) {
    // A bound that changed (typed value, slider, URL) shows its new value.
    // The other field keeps what is being typed in it.
    // With no filter left (cleared by another control) both show the range,
    // even when the cleared filter was the full range.
    setInputs({
      range,
      filtered,
      text: [
        minChanged || !filtered ? String(range[0]) : inputs.text[0]!,
        maxChanged || !filtered ? String(range[1]) : inputs.text[1]!,
      ],
    })
  }

  const formatValue = React.useCallback((value: number) => {
    return value.toLocaleString(undefined, { maximumFractionDigits: 0 })
  }, [])

  // Match count: rows that fall inside the currently-selected range,
  // sourced from the faceted row model so the number reflects "matches
  // before this filter is applied" within the current cross-filter
  // context. Renders inside the popover next to the label so the user
  // sees the hit count for the active range as they drag the slider.
  const facetedRows = useTableValue(column, c => c.getFacetedRowModel().rows)
  const matchCount = React.useMemo(() => {
    const [filterMin, filterMax] = range
    let count = 0
    for (const row of facetedRows) {
      const raw = row.getValue(column.id)
      if (raw == null) continue // blank is not 0
      const value = cleanNumber(toNumber(raw))
      if (!Number.isFinite(value)) continue
      if (value >= filterMin && value <= filterMax) count += 1
    }
    return count
  }, [range, facetedRows, column.id])

  const applyFilterValue = React.useCallback(
    (value: [number, number] | undefined) => {
      column.setFilterValue(value)
      onValueChange?.(value)
    },
    [column, onValueChange],
  )

  const onRangeValueChange = React.useCallback(
    (value: string | number, isMin?: boolean) => {
      const numValue = Number(value)
      const currentValues = range
      setInputs(prev => ({
        ...prev,
        text: isMin
          ? [String(value), prev.text[1]!]
          : [prev.text[0]!, String(value)],
      }))

      if (value === "") {
        // Allow empty value, don't update filter
        return
      }

      if (
        !Number.isNaN(numValue) &&
        (isMin
          ? numValue >= min && numValue <= currentValues[1]
          : numValue <= max && numValue >= currentValues[0])
      ) {
        applyFilterValue(
          isMin ? [numValue, currentValues[1]] : [currentValues[0], numValue],
        )
      }
    },
    [min, max, range, applyFilterValue],
  )

  const onSliderValueChange = React.useCallback(
    // Radix sliders emit number[]; Base UI emits number | readonly number[]
    (value: RangeValue | number | readonly number[]) => {
      if (Array.isArray(value) && value.length === 2) {
        applyFilterValue([value[0], value[1]])
      }
    },
    [applyFilterValue],
  )

  const onReset = React.useCallback(
    (event: React.MouseEvent) => {
      // Always stop the bubble — the previous DIV-only check let SVG/icon
      // clicks reach the popover trigger and re-open it on Clear.
      event.stopPropagation()
      // Clear also drops text that was typed but never became a valid value.
      setInputs({
        range: [min, max],
        filtered: false,
        text: [String(min), String(max)],
      })
      applyFilterValue(undefined)
    },
    [applyFilterValue, min, max],
  )

  return (
    <Popover
      // UI SDK renders popups in place: in a table header or cell the content
      // would take the cell's styles, so it goes to the body.
      container={typeof document === "undefined" ? null : document.body}
    >
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className={getFilterButtonClass(!!columnFilterValue)}
          />
        }
      >
        {columnFilterValue ? (
          <div
            role="button"
            aria-label={`Clear ${label} filter`}
            tabIndex={0}
            className="rounded-sm opacity-70 transition-opacity hover:opacity-100 focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
            onClick={onReset}
            onKeyDown={e => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                // The icon goes away: keep focus on the filter button.
                e.currentTarget.closest("button")?.focus()
                onReset(e as unknown as React.MouseEvent)
              }
            }}
          >
            <XCircle />
          </div>
        ) : (
          <PlusCircle />
        )}
        <span>{label}</span>
        {columnFilterValue ? (
          <>
            <Separator
              orientation="vertical"
              className="mx-0.5 data-[orientation=vertical]:h-4"
            />
            {formatValue(columnFilterValue[0])} -{" "}
            {formatValue(columnFilterValue[1])}
            {unit ? ` ${unit}` : ""}
          </>
        ) : null}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        // Capped so a long description wraps instead of stretching the
        // popover across the screen. fill-mode-forwards holds the closed
        // style until unmount, so the content does not flash.
        className="flex w-auto max-w-80 flex-col gap-4 data-closed:fill-mode-forwards"
      >
        <div className="flex flex-col gap-3">
          <div className="flex h-5 items-center justify-between gap-2">
            <p className="leading-5 font-medium peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
              {label}
            </p>
            <span className="inline-flex h-5 items-center justify-center rounded-sm bg-secondary px-1.5 text-xs leading-none font-normal text-secondary-foreground tabular-nums">
              {matchCount}
            </span>
          </div>
          {description && (
            <p
              id={`${id}-description`}
              className="text-sm text-muted-foreground"
            >
              {description}
            </p>
          )}
          <div className="flex items-center gap-2">
            <Label htmlFor={`${id}-from`} className="sr-only">
              From
            </Label>
            <div className="relative flex-1">
              <Input
                id={`${id}-from`}
                type="number"
                aria-label={`${label} minimum value`}
                aria-describedby={description ? `${id}-description` : undefined}
                aria-valuemin={min}
                aria-valuemax={max}
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder={min.toString()}
                min={min}
                max={max}
                value={inputs.text[0]}
                onChange={event =>
                  onRangeValueChange(String(event.target.value), true)
                }
                className={cn("h-8 w-full", unit && "pr-8")}
              />
              {unit && (
                <span className="absolute top-0 right-0 bottom-0 mt-0.5 mr-0.5 flex h-7 items-center rounded-r-md bg-accent px-2 text-sm text-muted-foreground">
                  {unit}
                </span>
              )}
            </div>
            <Label htmlFor={`${id}-to`} className="sr-only">
              to
            </Label>
            <div className="relative flex-1">
              <Input
                id={`${id}-to`}
                type="number"
                aria-label={`${label} maximum value`}
                aria-describedby={description ? `${id}-description` : undefined}
                aria-valuemin={min}
                aria-valuemax={max}
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder={max.toString()}
                min={min}
                max={max}
                value={inputs.text[1]}
                onChange={event =>
                  onRangeValueChange(String(event.target.value))
                }
                className={cn("h-8 w-full", unit && "pr-8")}
              />
              {unit && (
                <span className="absolute top-0 right-0 bottom-0 mt-0.5 mr-0.5 flex h-7 items-center rounded-r-md bg-accent px-2 text-sm text-muted-foreground">
                  {unit}
                </span>
              )}
            </div>
          </div>
          <Label
            id={`${id}-slider-label`}
            htmlFor={`${id}-slider`}
            className="sr-only"
          >
            {label} slider
          </Label>
          <Slider
            id={`${id}-slider`}
            // Names the thumbs: a label's `for` can't point at a slider. Base UI
            // passes aria-labelledby on to each thumb; React Aria points each
            // thumb at the group, which only its aria-label names. The group role
            // lets the root carry a name on Radix UI, whose root has no role (the
            // other bases' roots are groups already).
            role="group"
            aria-labelledby={`${id}-slider-label`}
            aria-label={`${label} slider`}
            min={min}
            max={max}
            step={step}
            value={range}
            onValueChange={onSliderValueChange}
          />
        </div>
        <Button
          aria-label={`Clear ${label} filter`}
          variant="outline"
          size="sm"
          onClick={onReset}
        >
          Clear
        </Button>
      </PopoverContent>
    </Popover>
  )
}

/**
 * @required displayName is required for auto feature detection
 * @see "feature-detection.ts"
 */

TableSliderFilter.displayName = "TableSliderFilter"
