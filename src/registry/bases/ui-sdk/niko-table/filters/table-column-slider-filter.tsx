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
import { CircleHelp, SlidersHorizontal } from "lucide-react"

import {
  DropdownMenu,
  DropdownMenuSeparator,
  DropdownMenuGroup,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { useTableValue } from "../core/data-table-context"
import { getSliderRange } from "../lib/slider-range"
import { cn } from "@/lib/utils"
import { useDerivedColumnTitle } from "../hooks/use-derived-column-title"
import { TABLE_TOOLTIP_DELAY_MS } from "../lib/constants"

import { rangeFilterValue } from "../lib/filter-functions"
import type { DataTableColumn } from "../types"
import type { RowData } from "@tanstack/react-table"

// Whether two range bounds are the same. NaN (a filter value that is not a
// number) never equals itself, so it is compared explicitly; otherwise the
// fields would set state on every render. === keeps 0 and -0 equal, so a
// typed "-0" keeps its minus sign.
function sameBound(a: number, b: number) {
  return a === b || (Number.isNaN(a) && Number.isNaN(b))
}

type RangeValue = [number, number]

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

function getIsValidRange(value: unknown): value is RangeValue {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === "number" &&
    typeof value[1] === "number"
  )
}

/**
 * Slider filter options for composing inside TableColumnActions.
 * Renders as inline slider with min/max inputs.
 *
 * @example
 * ```tsx
 * // Inside TableColumnActions
 * <TableColumnActions column={column}>
 *   <TableColumnSliderFilterOptions
 *     column={column}
 *     min={0}
 *     max={1000}
 *   />
 * </TableColumnActions>
 * ```
 */
export function TableColumnSliderFilterOptions<TData extends RowData, TValue>({
  column,
  title,
  range: manualRange,
  min: manualMin,
  max: manualMax,
  step: manualStep,
  unit: manualUnit,
  onValueChange,
  withSeparator = true,
}: {
  column: DataTableColumn<TData, TValue>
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
  /** Whether to render a separator before the options. Defaults to true. */
  withSeparator?: boolean
}) {
  const id = React.useId()

  const columnFilterValue = parseValuesAsNumbers(
    rangeFilterValue(useTableValue(column, c => c.getFilterValue())),
  )

  const defaultRange = column.columnDef.meta?.range
  const unit = manualUnit ?? column.columnDef.meta?.unit

  // Capture faceted min/max as scalars so the memo re-runs when filters/data change.
  const facetedMin = useTableValue(column, c => c.getFacetedMinMaxValues()?.[0])
  const facetedMax = useTableValue(column, c => c.getFacetedMinMaxValues()?.[1])

  // Compute range values - memoized to avoid recalculation
  const { min, max, step } = React.useMemo<{
    min: number
    max: number
    step: number
  }>(() => {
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

  const derivedTitle = useDerivedColumnTitle(column, column.id, title)
  const labelText = "Range Filter"
  const description = column.columnDef.meta?.description
  const tooltipText = "Set a range to filter values"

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

  const onReset = React.useCallback(() => {
    // Clear also drops text that was typed but never became a valid value.
    setInputs({
      range: [min, max],
      filtered: false,
      text: [String(min), String(max)],
    })
    applyFilterValue(undefined)
  }, [applyFilterValue, min, max])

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
          // UI SDK's menu focuses itself when the pointer leaves it while an
          // item is highlighted: keep focus in the field being typed in.
          onBlur={event => {
            const menu = event.currentTarget.closest('[role="menu"]')
            if (menu && event.relatedTarget === menu) event.target.focus()
          }}
        >
          <div className="px-2 py-2">
            <div className="flex flex-col gap-3">
              {description && (
                <p
                  id={`${id}-description`}
                  className="max-w-56 text-xs text-muted-foreground"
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
                    aria-label={`${derivedTitle} minimum value`}
                    aria-describedby={
                      description ? `${id}-description` : undefined
                    }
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
                    aria-label={`${derivedTitle} maximum value`}
                    aria-describedby={
                      description ? `${id}-description` : undefined
                    }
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
                {derivedTitle} slider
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
                aria-label={`${derivedTitle} slider`}
                min={min}
                max={max}
                step={step}
                value={range}
                onValueChange={onSliderValueChange}
                className="w-full"
              />
              <Button
                aria-label={`Clear ${derivedTitle} filter`}
                variant="outline"
                size="sm"
                onClick={onReset}
                className="w-full"
              >
                Clear
              </Button>
            </div>
          </div>
        </div>
      </DropdownMenuGroup>
    </>
  )
}

TableColumnSliderFilterOptions.displayName = "TableColumnSliderFilterOptions"

/**
 * Standalone slider filter menu for column headers.
 * Shows a filter button that opens a popover with a range slider.
 *
 * @example
 * ```tsx
 * // Standalone usage
 * <TableColumnSliderFilterMenu
 *   column={column}
 *   min={0}
 *   max={1000}
 * />
 * ```
 */
export function TableColumnSliderFilterMenu<TData extends RowData, TValue>({
  column,
  title,
  className,
  ...props
}: Omit<
  React.ComponentProps<typeof TableColumnSliderFilterOptions>,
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
        <SlidersHorizontal className="size-3.5" />
        <span className="sr-only">Filter by range</span>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-52 p-0 data-closed:fill-mode-forwards"
      >
        {/* A closed menu root, so the options' group, label and separator
            find their menu: UI SDK's menu parts throw outside one. */}
        <DropdownMenu>
          <TableColumnSliderFilterOptions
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

TableColumnSliderFilterMenu.displayName = "TableColumnSliderFilterMenu"
