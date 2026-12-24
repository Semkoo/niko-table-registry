"use client"
"use no memo"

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
// Inline-filter module: utilities, sync hooks, value-input renderers, and the
// `TableInline` toolbar.

import {
  fromDate,
  getLocalTimeZone,
  toCalendarDate,
} from "@internationalized/date"
import type { RowData } from "@tanstack/react-table"
import {
  BadgeCheck,
  CalendarIcon,
  Check,
  ListFilter,
  Text,
  X,
} from "lucide-react"
import * as React from "react"
import { Header, type KeyboardEvent } from "react-aria-components"

import { Button } from "@/components/ui/button"
import { Calendar, RangeCalendar } from "@/components/ui/calendar"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Input } from "@/components/ui/input"
import { Popover, PopoverTrigger } from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  createFilterId,
  getCompatibleFilterValueForOperator,
  getDefaultFilterOperator,
  getFilterOperators,
} from "../lib/data-table"
import { formatDate } from "../lib/format"
import { useKeyboardShortcut } from "../hooks/use-keyboard-shortcut"
import {
  useInitialFilters,
  useSyncFiltersWithTable,
} from "../hooks/use-sync-filters-with-table"
import { cn } from "@/lib/utils"
import {
  FILTER_OPERATORS,
  FILTER_VARIANTS,
  JOIN_OPERATORS,
  KEYBOARD_SHORTCUTS,
} from "../lib/constants"
import { dataTableConfig } from "../config/data-table"
import type {
  DataTableColumn,
  DataTableInstance,
  ExtendedColumnFilter,
  FilterOperator,
  JoinOperator,
  Option,
} from "../types"
import { TableRangeFilter } from "./table-range-filter"

/** A JS `Date` as React Aria's calendar value, in the user's time zone. */
function toCalendarValue(date: Date) {
  return toCalendarDate(fromDate(date, getLocalTimeZone()))
}

export interface TableInlineProps<
  TData extends RowData,
> extends React.ComponentProps<"div"> {
  table: DataTableInstance<TData>
  filters?: ExtendedColumnFilter<TData>[]
  onFiltersChange?: (filters: ExtendedColumnFilter<TData>[]) => void
  precomputedOptions?: Record<string, Option[]>
  mergeStrategy?: "preserve" | "augment" | "replace"
}

function resolveInlineOptions<TData extends RowData>(
  column: DataTableColumn<TData>,
  generatedOptions: Option[] | undefined,
  mergeStrategy: "preserve" | "augment" | "replace" = "preserve",
): Option[] | undefined {
  const meta = column.columnDef.meta
  const staticOptions = meta?.options?.length ? meta.options : undefined
  const effectiveMerge = meta?.mergeStrategy ?? mergeStrategy

  if (effectiveMerge === "preserve" && staticOptions) return staticOptions
  return generatedOptions?.length ? generatedOptions : staticOptions
}

export function TableInline<TData extends RowData>({
  table,
  filters: controlledFilters,
  onFiltersChange: controlledOnFiltersChange,
  precomputedOptions,
  mergeStrategy,
  children,
  className,
  ...props
}: TableInlineProps<TData>) {
  const id = React.useId()

  // Check if we're in controlled mode
  const isControlled = controlledFilters !== undefined

  // Get initial filters from table state (for URL restoration)
  const initialFilters = useInitialFilters(table, controlledFilters)

  // Internal state - manages filters when not controlled
  const [internalFilters, setInternalFilters] =
    React.useState<ExtendedColumnFilter<TData>[]>(initialFilters)

  // Use controlled values if provided, otherwise use internal state
  const filters = controlledFilters ?? internalFilters

  // Sync filters with table state (handles both controlled and uncontrolled)
  useSyncFiltersWithTable(table, filters, isControlled, setInternalFilters)

  // Handler that works with both controlled and internal state
  const onFiltersChange = React.useCallback(
    (newFilters: ExtendedColumnFilter<TData>[]) => {
      if (controlledOnFiltersChange) {
        // In controlled mode, just notify parent - don't call table methods
        // Parent will update URL state, which will flow back to table state via DataTableRoot
        controlledOnFiltersChange(newFilters)
      } else {
        // In uncontrolled mode, update internal state
        // Table sync happens via useSyncFiltersWithTable hook
        setInternalFilters(newFilters)
      }
    },
    [controlledOnFiltersChange],
  )

  const columns = React.useMemo(
    () => table.getAllLeafColumns().filter(column => column.getCanFilter()),
    // Depend on the column set, not just the (stable) table ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [table, table.options.columns],
  )

  const [open, setOpen] = React.useState(false)
  const [selectedColumn, setSelectedColumn] =
    React.useState<DataTableColumn<TData> | null>(null)
  const [inputValue, setInputValue] = React.useState("")
  const triggerRef = React.useRef<HTMLButtonElement>(null)

  // Clears the picked field once the popover has closed; cancelled on unmount.
  const resetTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  React.useEffect(() => () => clearTimeout(resetTimer.current), [])
  const resetLater = React.useCallback(() => {
    clearTimeout(resetTimer.current)
    resetTimer.current = setTimeout(() => {
      setSelectedColumn(null)
      setInputValue("")
    }, 100)
  }, [])

  const onOpenChange = React.useCallback(
    (open: boolean) => {
      setOpen(open)
      if (!open) resetLater()
    },
    [resetLater],
  )

  const onFilterAdd = React.useCallback(
    (column: DataTableColumn<TData>, value: string) => {
      if (
        !value.trim() &&
        column.columnDef.meta?.variant !== FILTER_VARIANTS.BOOLEAN
      ) {
        return
      }

      const filterValue =
        column.columnDef.meta?.variant === FILTER_VARIANTS.MULTI_SELECT
          ? [value]
          : value

      const filterWithoutId = {
        id: column.id as Extract<keyof TData, string>,
        value: filterValue,
        variant: column.columnDef.meta?.variant ?? FILTER_VARIANTS.TEXT,
        operator: getDefaultFilterOperator(
          column.columnDef.meta?.variant ?? FILTER_VARIANTS.TEXT,
        ),
        joinOperator: JOIN_OPERATORS.AND, // Default to AND for new filters
      }

      // The first free index: after a removal, the length can name a live filter
      let newFilterIndex = filters.length
      const isTaken = (filterId: string) =>
        filters.some(filter => filter.filterId === filterId)
      while (isTaken(createFilterId(filterWithoutId, newFilterIndex))) {
        newFilterIndex++
      }

      const newFilter: ExtendedColumnFilter<TData> = {
        ...filterWithoutId,
        filterId: createFilterId(filterWithoutId, newFilterIndex),
      }

      onFiltersChange([...filters, newFilter])
      setOpen(false)
      resetLater()
    },
    [filters, onFiltersChange, resetLater],
  )

  const onFilterRemove = React.useCallback(
    (filterId: string) => {
      const updatedFilters = filters.filter(
        filter => filter.filterId !== filterId,
      )
      onFiltersChange(updatedFilters)
      requestAnimationFrame(() => {
        triggerRef.current?.focus()
      })
    },
    [filters, onFiltersChange],
  )

  const onFilterUpdate = React.useCallback(
    (
      filterId: string,
      updates: Partial<Omit<ExtendedColumnFilter<TData>, "filterId">>,
    ) => {
      const updatedFilters = filters.map(filter => {
        if (filter.filterId === filterId) {
          return { ...filter, ...updates } as ExtendedColumnFilter<TData>
        }
        return filter
      })
      onFiltersChange(updatedFilters)
    },
    [filters, onFiltersChange],
  )

  const onFiltersReset = React.useCallback(() => {
    onFiltersChange([])
    // Reset means every filter, also values this bar has no row for (the
    // sync keeps those on ordinary writes). A controlled parent owns that.
    if (!isControlled) table.setColumnFilters([])
  }, [onFiltersChange, isControlled, table])

  // Toggle filter menu with 'F' key
  useKeyboardShortcut({
    key: KEYBOARD_SHORTCUTS.FILTER_TOGGLE,
    onTrigger: () => setOpen(prev => !prev),
  })

  // Remove last filter with Shift+F
  useKeyboardShortcut({
    key: KEYBOARD_SHORTCUTS.FILTER_REMOVE,
    requireShift: true,
    onTrigger: () => {
      if (filters.length > 0) {
        onFilterRemove(filters[filters.length - 1]?.filterId ?? "")
      }
    },
    condition: () => filters.length > 0,
  })

  const onInputKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      const key = event.key.toLowerCase()
      if (
        (key === KEYBOARD_SHORTCUTS.BACKSPACE ||
          key === KEYBOARD_SHORTCUTS.DELETE) &&
        !inputValue &&
        selectedColumn
      ) {
        event.preventDefault()
        setSelectedColumn(null)
      }
    },
    [inputValue, selectedColumn],
  )

  const onTriggerKeyDown = React.useCallback(
    (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      if (
        (key === KEYBOARD_SHORTCUTS.BACKSPACE ||
          key === KEYBOARD_SHORTCUTS.DELETE) &&
        filters.length > 0
      ) {
        event.preventDefault()
        onFilterRemove(filters[filters.length - 1]?.filterId ?? "")
        return
      }
      // React Aria stops every key the button handles; let the rest bubble
      // (the F shortcut listens on window).
      event.continuePropagation()
    },
    [filters, onFilterRemove],
  )

  return (
    <div
      role="toolbar"
      aria-orientation="horizontal"
      className={cn(
        "flex w-full items-start justify-between gap-2 p-1",
        className,
      )}
      {...props}
    >
      <div className="flex flex-1 flex-wrap items-center gap-2">
        {filters.map((filter, index) => (
          <React.Fragment key={filter.filterId}>
            {/* Show join operator selector before filter (except for first filter) */}
            {index > 0 && (
              <Select
                aria-label="Select join operator"
                value={filter.joinOperator || JOIN_OPERATORS.AND}
                onChange={key =>
                  // The key is null when nothing is selected; skip null and empty
                  key &&
                  onFilterUpdate(filter.filterId, {
                    joinOperator: String(key) as JoinOperator,
                  })
                }
              >
                <SelectTrigger
                  size="sm"
                  className="w-20 text-xs font-medium uppercase"
                >
                  <SelectValue>
                    {({ isPlaceholder, defaultChildren }) =>
                      isPlaceholder
                        ? filter.joinOperator || "and"
                        : defaultChildren
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {dataTableConfig.joinOperators.map(operator => (
                    <SelectItem
                      key={operator}
                      id={operator}
                      className="uppercase"
                    >
                      {operator}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <TableInlineFilterItem
              filter={filter}
              filterItemId={`${id}-filter-${filter.filterId}`}
              columns={columns}
              precomputedOptions={precomputedOptions}
              mergeStrategy={mergeStrategy}
              onFilterUpdate={onFilterUpdate}
              onFilterRemove={onFilterRemove}
            />
          </React.Fragment>
        ))}
        {filters.length > 0 && (
          <Button
            aria-label="Clear all filters"
            variant="outline"
            size="icon"
            className="size-8"
            onPress={onFiltersReset}
            // React Aria's Button drops `title`; put it on the <button>.
            render={domProps => (
              <button {...domProps} title="Clear all filters" />
            )}
          >
            <X />
          </Button>
        )}
        <PopoverTrigger isOpen={open} onOpenChange={onOpenChange}>
          <Button
            aria-label="Open filter command menu"
            variant="outline"
            size="sm"
            ref={triggerRef}
            onKeyDown={onTriggerKeyDown}
            render={domProps => (
              <button {...domProps} title="Add filter (Press F)" />
            )}
          >
            <ListFilter />
            Add filter
          </Button>
          <Popover
            placement="bottom start"
            // 24px: React Aria keeps 12px from each viewport edge.
            className="w-fit max-w-[calc(100vw-24px)] p-0"
          >
            <Command inputValue={inputValue} onInputChange={setInputValue}>
              <CommandInput
                aria-label={
                  selectedColumn
                    ? (selectedColumn.columnDef.meta?.label ??
                      selectedColumn.id)
                    : "Search fields..."
                }
                placeholder={
                  selectedColumn
                    ? (selectedColumn.columnDef.meta?.label ??
                      selectedColumn.id)
                    : "Search fields..."
                }
                onKeyDown={onInputKeyDown}
              />
              <CommandList
                aria-label="Suggestions"
                // cmdk never closed its popover; onFilterAdd closes it.
                shouldCloseOnSelect={false}
                shouldFocusWrap
                renderEmptyState={
                  selectedColumn
                    ? resolveInlineOptions(
                        selectedColumn,
                        precomputedOptions?.[selectedColumn.id],
                        mergeStrategy,
                      )?.length
                      ? () => <CommandEmpty>No options found.</CommandEmpty>
                      : undefined
                    : () => <CommandEmpty>No fields found.</CommandEmpty>
                }
              >
                {selectedColumn ? (
                  <FilterValueSelector
                    column={selectedColumn}
                    options={resolveInlineOptions(
                      selectedColumn,
                      precomputedOptions?.[selectedColumn.id],
                      mergeStrategy,
                    )}
                    value={inputValue}
                    onSelect={value => onFilterAdd(selectedColumn, value)}
                  />
                ) : (
                  <CommandGroup>
                    {columns.map(column => (
                      <CommandItem
                        key={column.id}
                        // Filters on the column id, as cmdk did.
                        textValue={column.id}
                        onAction={() => {
                          setSelectedColumn(column)
                          // Focus stays in the search box: React Aria's
                          // list focuses its items virtually.
                          setInputValue("")
                        }}
                      >
                        {column.columnDef.meta?.icon && (
                          <column.columnDef.meta.icon />
                        )}
                        <span className="truncate">
                          {column.columnDef.meta?.label ?? column.id}
                        </span>
                        <span data-slot="command-shortcut" hidden />
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}
              </CommandList>
            </Command>
          </Popover>
        </PopoverTrigger>
      </div>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  )
}
TableInline.displayName = "TableInline"

interface TableInlineFilterItemProps<TData extends RowData> {
  filter: ExtendedColumnFilter<TData>
  filterItemId: string
  columns: DataTableColumn<TData>[]
  precomputedOptions?: Record<string, Option[]>
  mergeStrategy?: "preserve" | "augment" | "replace"
  onFilterUpdate: (
    filterId: string,
    updates: Partial<Omit<ExtendedColumnFilter<TData>, "filterId">>,
  ) => void
  onFilterRemove: (filterId: string) => void
}

function TableInlineFilterItem<TData extends RowData>({
  filter,
  filterItemId,
  columns,
  precomputedOptions,
  mergeStrategy,
  onFilterUpdate,
  onFilterRemove,
}: TableInlineFilterItemProps<TData>) {
  const [showFieldSelector, setShowFieldSelector] = React.useState(false)
  const [showOperatorSelector, setShowOperatorSelector] = React.useState(false)
  const [showValueSelector, setShowValueSelector] = React.useState(false)

  const column = columns.find(column => column.id === filter.id)

  const inputId = `${filterItemId}-input`

  const columnMeta = column?.columnDef.meta
  const filterOperators = getFilterOperators(filter.variant)

  const onItemKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement
      ) {
        return
      }

      if (showFieldSelector || showOperatorSelector || showValueSelector) {
        return
      }

      const key = event.key.toLowerCase()
      if (
        key === KEYBOARD_SHORTCUTS.BACKSPACE ||
        key === KEYBOARD_SHORTCUTS.DELETE
      ) {
        event.preventDefault()
        onFilterRemove(filter.filterId)
      }
    },
    [
      filter.filterId,
      showFieldSelector,
      showOperatorSelector,
      showValueSelector,
      onFilterRemove,
    ],
  )

  if (!column) return null

  return (
    <div
      key={filter.filterId}
      role="listitem"
      id={filterItemId}
      className="flex h-8 items-center rounded-md bg-background"
      onKeyDown={onItemKeyDown}
    >
      <PopoverTrigger
        isOpen={showFieldSelector}
        onOpenChange={setShowFieldSelector}
      >
        <Button
          variant="ghost"
          size="sm"
          className="rounded-none rounded-l-md border border-r-0 border-input font-normal dark:bg-input/30"
          // React Aria's Button drops `title`; put it on the <button>.
          render={domProps => <button {...domProps} title="Change field" />}
        >
          {columnMeta?.icon && (
            <columnMeta.icon className="text-muted-foreground" />
          )}
          {columnMeta?.label ?? column.id}
        </Button>
        <Popover placement="bottom start" className="w-48 p-0">
          <Command>
            <CommandInput
              aria-label="Search fields..."
              placeholder="Search fields..."
            />
            <CommandList
              aria-label="Suggestions"
              // cmdk never closed its popover; the item closes it.
              shouldCloseOnSelect={false}
              shouldFocusWrap
              renderEmptyState={() => (
                <CommandEmpty>No fields found.</CommandEmpty>
              )}
            >
              <CommandGroup>
                {columns.map(column => (
                  <CommandItem
                    key={column.id}
                    // Filters on the column id, as cmdk did.
                    textValue={column.id}
                    onAction={() => {
                      onFilterUpdate(filter.filterId, {
                        id: column.id as Extract<keyof TData, string>,
                        variant:
                          column.columnDef.meta?.variant ??
                          FILTER_VARIANTS.TEXT,
                        operator: getDefaultFilterOperator(
                          column.columnDef.meta?.variant ??
                            FILTER_VARIANTS.TEXT,
                        ),
                        value: "",
                      })

                      setShowFieldSelector(false)
                    }}
                  >
                    {column.columnDef.meta?.icon && (
                      <column.columnDef.meta.icon />
                    )}
                    <span className="truncate">
                      {column.columnDef.meta?.label ?? column.id}
                    </span>
                    <Check
                      className={cn(
                        "ml-auto",
                        column.id === filter.id ? "opacity-100" : "opacity-0",
                      )}
                    />
                    <span data-slot="command-shortcut" hidden />
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </Popover>
      </PopoverTrigger>
      <Select
        aria-label="Change operator"
        isOpen={showOperatorSelector}
        onOpenChange={setShowOperatorSelector}
        value={filter.operator}
        onChange={key => {
          // The key is null when nothing is selected; skip null and empty
          if (!key) return
          const operator = String(key) as FilterOperator
          onFilterUpdate(filter.filterId, {
            operator,
            value: getCompatibleFilterValueForOperator(operator, filter.value),
          })
        }}
      >
        <SelectTrigger
          size="sm"
          className="rounded-none border-r-0 px-2.5 lowercase shadow-none [&_svg]:hidden"
          render={domProps => <button {...domProps} title="Change operator" />}
        >
          <SelectValue>
            {({ isPlaceholder, defaultChildren }) =>
              isPlaceholder ? filter.operator : defaultChildren
            }
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {filterOperators.map(operator => (
            <SelectItem
              key={operator.value}
              className="lowercase"
              id={operator.value}
            >
              {operator.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {onFilterInputRender({
        filter,
        column,
        inputId,
        onFilterUpdate,
        showValueSelector,
        setShowValueSelector,
        precomputedOptions,
        mergeStrategy,
      })}
      <Button
        aria-controls={filterItemId}
        render={domProps => (
          <button
            {...domProps}
            title={`Remove ${columnMeta?.label ?? column.id} filter`}
          />
        )}
        variant="ghost"
        size="sm"
        className="h-full rounded-none rounded-r-md border border-l-0 border-input px-1.5 font-normal dark:bg-input/30"
        onPress={() => onFilterRemove(filter.filterId)}
      >
        <X className="size-3.5" />
      </Button>
    </div>
  )
}
TableInlineFilterItem.displayName = "TableInlineFilterItem"

interface FilterValueSelectorProps<TData extends RowData> {
  column: DataTableColumn<TData>
  options?: Option[]
  value: string
  onSelect: (value: string) => void
}

function FilterValueSelector<TData extends RowData>({
  column,
  options,
  value,
  onSelect,
}: FilterValueSelectorProps<TData>) {
  const variant = column.columnDef.meta?.variant ?? FILTER_VARIANTS.TEXT

  switch (variant) {
    case FILTER_VARIANTS.BOOLEAN:
      return (
        <CommandGroup>
          <CommandItem textValue="true" onAction={() => onSelect("true")}>
            True
            <span data-slot="command-shortcut" hidden />
          </CommandItem>
          <CommandItem textValue="false" onAction={() => onSelect("false")}>
            False
            <span data-slot="command-shortcut" hidden />
          </CommandItem>
        </CommandGroup>
      )

    case FILTER_VARIANTS.SELECT:
    case FILTER_VARIANTS.MULTI_SELECT:
      return (
        <CommandGroup>
          {/* Cross-filter narrowing: hide options at count 0 (matches the
              rule used by `TableColumnFacetedFilterMenu` and the filter
              menu). Pure label-only option lists (no counts) render
              unchanged. */}
          {(options ?? column.columnDef.meta?.options)
            ?.filter((option: Option) => option.count !== 0)
            .map((option: Option) => (
              <CommandItem
                key={option.value}
                textValue={option.value}
                onAction={() => onSelect(option.value)}
              >
                {option.icon && <option.icon />}
                <span className="truncate">{option.label}</span>
                {option.count && (
                  <span className="ml-auto font-mono text-xs">
                    {option.count}
                  </span>
                )}
                <span data-slot="command-shortcut" hidden />
              </CommandItem>
            ))}
        </CommandGroup>
      )

    case FILTER_VARIANTS.DATE:
    case FILTER_VARIANTS.DATE_RANGE:
      return (
        // A Menu drops anything that is not a menu node: the calendar sits in
        // a non-focusable Header (top level, as a section holding only it
        // would be filtered out as empty).
        <Header
          role="presentation"
          // The menu's Tab handler moves focus out of the list; Tab moves
          // between the calendar's own controls instead.
          onKeyDown={event => {
            if (event.key === "Tab") event.stopPropagation()
          }}
          // The menu moves focus to its first item when focus enters it.
          onFocus={event => event.stopPropagation()}
        >
          <Calendar
            captionLayout="dropdown"
            value={value ? toCalendarValue(new Date(value)) : null}
            onChange={date =>
              onSelect(date.toDate(getLocalTimeZone()).getTime().toString())
            }
          />
        </Header>
      )

    default: {
      const isEmpty = !value.trim()

      return (
        <CommandGroup>
          <CommandItem
            textValue={value}
            onAction={() => onSelect(value)}
            isDisabled={isEmpty}
          >
            {isEmpty ? (
              <>
                <Text />
                <span>Type to add filter...</span>
              </>
            ) : (
              <>
                <BadgeCheck />
                <span className="truncate">Filter by &quot;{value}&quot;</span>
              </>
            )}
            <span data-slot="command-shortcut" hidden />
          </CommandItem>
        </CommandGroup>
      )
    }
  }
}
FilterValueSelector.displayName = "FilterValueSelector"

function onFilterInputRender<TData extends RowData>({
  filter,
  column,
  inputId,
  onFilterUpdate,
  showValueSelector,
  setShowValueSelector,
  precomputedOptions,
  mergeStrategy,
}: {
  filter: ExtendedColumnFilter<TData>
  column: DataTableColumn<TData>
  inputId: string
  onFilterUpdate: (
    filterId: string,
    updates: Partial<Omit<ExtendedColumnFilter<TData>, "filterId">>,
  ) => void
  showValueSelector: boolean
  setShowValueSelector: (value: boolean) => void
  precomputedOptions?: Record<string, Option[]>
  mergeStrategy?: "preserve" | "augment" | "replace"
}) {
  if (
    filter.operator === FILTER_OPERATORS.EMPTY ||
    filter.operator === FILTER_OPERATORS.NOT_EMPTY
  ) {
    return (
      <div
        id={inputId}
        role="status"
        aria-label={`${column.columnDef.meta?.label} filter is ${
          filter.operator === FILTER_OPERATORS.EMPTY ? "empty" : "not empty"
        }`}
        aria-live="polite"
        className="h-full w-16 rounded-none border border-input bg-transparent px-1.5 py-0.5 text-muted-foreground dark:bg-input/30"
      />
    )
  }

  switch (filter.variant) {
    case FILTER_VARIANTS.TEXT:
    case FILTER_VARIANTS.NUMBER:
    case FILTER_VARIANTS.RANGE: {
      if (
        (filter.variant === FILTER_VARIANTS.RANGE &&
          filter.operator === FILTER_OPERATORS.BETWEEN) ||
        filter.operator === FILTER_OPERATORS.BETWEEN
      ) {
        return (
          <TableRangeFilter
            filter={filter}
            column={column}
            inputId={inputId}
            onFilterUpdate={onFilterUpdate}
            className="h-full w-28 shrink-0 gap-0 **:data-[slot='range-min']:border-r-0 [&_input]:rounded-none [&_input]:px-1.5"
          />
        )
      }

      const isNumber =
        filter.variant === FILTER_VARIANTS.NUMBER ||
        filter.variant === FILTER_VARIANTS.RANGE

      return (
        <Input
          id={inputId}
          type={isNumber ? FILTER_VARIANTS.NUMBER : FILTER_VARIANTS.TEXT}
          inputMode={isNumber ? "numeric" : undefined}
          placeholder={column.columnDef.meta?.placeholder ?? "Enter value..."}
          className="h-full w-24 rounded-none px-1.5"
          value={typeof filter.value === "string" ? filter.value : ""}
          onChange={event =>
            onFilterUpdate(filter.filterId, { value: event.target.value })
          }
        />
      )
    }

    case FILTER_VARIANTS.BOOLEAN: {
      return (
        <Select
          aria-label={`${column.columnDef.meta?.label} boolean filter`}
          isOpen={showValueSelector}
          onOpenChange={setShowValueSelector}
          value={String(filter.value ?? "")}
          onChange={key =>
            // The key is null when nothing is selected; skip null and empty
            key && onFilterUpdate(filter.filterId, { value: String(key) })
          }
        >
          <SelectTrigger
            id={inputId}
            className="rounded-none bg-transparent px-1.5 py-0.5 [&_svg]:hidden"
          >
            <SelectValue>
              {({ isPlaceholder, defaultChildren }) =>
                isPlaceholder ? "Select a value..." : defaultChildren
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {dataTableConfig.booleanValues.map(option => (
              <SelectItem key={option.value} id={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )
    }

    case FILTER_VARIANTS.SELECT:
    case FILTER_VARIANTS.MULTI_SELECT: {
      const inputListboxId = `${inputId}-listbox`

      const options =
        resolveInlineOptions(
          column,
          precomputedOptions?.[column.id],
          mergeStrategy,
        ) ?? []
      const selectedValues = Array.isArray(filter.value)
        ? filter.value
        : [filter.value]

      const selectedOptions = options.filter((option: Option) =>
        selectedValues.includes(option.value),
      )

      return (
        <PopoverTrigger
          isOpen={showValueSelector}
          onOpenChange={setShowValueSelector}
        >
          <Button
            id={inputId}
            aria-controls={inputListboxId}
            variant="ghost"
            size="sm"
            className="h-full min-w-16 rounded-none border border-input px-1.5 font-normal dark:bg-input/30"
          >
            {selectedOptions.length === 0 ? (
              filter.variant === FILTER_VARIANTS.MULTI_SELECT ? (
                "Select options..."
              ) : (
                "Select option..."
              )
            ) : (
              <>
                <div className="flex items-center -space-x-2 rtl:space-x-reverse">
                  {selectedOptions.map((selectedOption: Option) =>
                    selectedOption.icon ? (
                      <div
                        key={selectedOption.value}
                        className="rounded-full border bg-background p-0.5"
                      >
                        <selectedOption.icon className="size-3.5" />
                      </div>
                    ) : null,
                  )}
                </div>
                <span className="truncate">
                  {selectedOptions.length > 1
                    ? `${selectedOptions.length} selected`
                    : selectedOptions[0]?.label}
                </span>
              </>
            )}
          </Button>
          <Popover placement="bottom start" className="w-48 p-0">
            {/* React Aria's popover takes no `id`; it goes on a wrapper. */}
            <div id={inputListboxId} className="contents">
              <Command>
                <CommandInput
                  aria-label="Search options..."
                  placeholder="Search options..."
                />
                <CommandList
                  aria-label="Suggestions"
                  // cmdk never closed its popover; it stays open to pick more.
                  shouldCloseOnSelect={false}
                  renderEmptyState={() => (
                    <CommandEmpty>No options found.</CommandEmpty>
                  )}
                >
                  <CommandGroup>
                    {options.map((option: Option) => (
                      <CommandItem
                        key={option.value}
                        // Filters on the option's value, as cmdk did.
                        textValue={option.value}
                        onAction={() => {
                          const value =
                            filter.variant === FILTER_VARIANTS.MULTI_SELECT
                              ? selectedValues.includes(option.value)
                                ? selectedValues.filter(v => v !== option.value)
                                : [...selectedValues, option.value]
                              : option.value
                          onFilterUpdate(filter.filterId, { value })
                        }}
                      >
                        {option.icon && <option.icon />}
                        <span className="truncate">{option.label}</span>
                        {filter.variant === FILTER_VARIANTS.MULTI_SELECT && (
                          <Check
                            className={cn(
                              "ml-auto",
                              selectedValues.includes(option.value)
                                ? "opacity-100"
                                : "opacity-0",
                            )}
                          />
                        )}
                        <span data-slot="command-shortcut" hidden />
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </div>
          </Popover>
        </PopoverTrigger>
      )
    }

    case FILTER_VARIANTS.DATE:
    case FILTER_VARIANTS.DATE_RANGE: {
      const inputListboxId = `${inputId}-listbox`

      const dateValue = Array.isArray(filter.value)
        ? filter.value.filter(Boolean)
        : [filter.value, filter.value].filter(Boolean)

      const displayValue =
        filter.operator === FILTER_OPERATORS.BETWEEN && dateValue.length === 2
          ? `${formatDate(new Date(Number(dateValue[0])))} - ${formatDate(
              new Date(Number(dateValue[1])),
            )}`
          : dateValue[0]
            ? formatDate(new Date(Number(dateValue[0])))
            : "Pick date..."

      return (
        <PopoverTrigger
          isOpen={showValueSelector}
          onOpenChange={setShowValueSelector}
        >
          <Button
            id={inputId}
            aria-controls={inputListboxId}
            variant="ghost"
            size="sm"
            className={cn(
              "h-full rounded-none border border-input px-1.5 font-normal dark:bg-input/30",
              !filter.value && "text-muted-foreground",
            )}
          >
            <CalendarIcon className="size-3.5" />
            <span className="truncate">{displayValue}</span>
          </Button>
          <Popover placement="bottom start" className="w-auto p-0">
            <div id={inputListboxId} className="contents">
              {filter.operator === FILTER_OPERATORS.BETWEEN ? (
                <RangeCalendar
                  captionLayout="dropdown"
                  value={
                    dateValue.length === 2
                      ? {
                          start: toCalendarValue(
                            new Date(Number(dateValue[0])),
                          ),
                          end: toCalendarValue(new Date(Number(dateValue[1]))),
                        }
                      : null
                  }
                  onChange={range => {
                    onFilterUpdate(filter.filterId, {
                      value: [
                        range.start
                          .toDate(getLocalTimeZone())
                          .getTime()
                          .toString(),
                        range.end
                          .toDate(getLocalTimeZone())
                          .getTime()
                          .toString(),
                      ],
                    })
                  }}
                />
              ) : (
                <Calendar
                  captionLayout="dropdown"
                  value={
                    dateValue[0]
                      ? toCalendarValue(new Date(Number(dateValue[0])))
                      : null
                  }
                  onChange={date => {
                    onFilterUpdate(filter.filterId, {
                      value: date
                        .toDate(getLocalTimeZone())
                        .getTime()
                        .toString(),
                    })
                  }}
                />
              )}
            </div>
          </Popover>
        </PopoverTrigger>
      )
    }

    default:
      return null
  }
}
