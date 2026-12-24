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
import { dateParts, toISODate } from "@ui-sdk/react/date"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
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

/** A `yyyy-MM-dd` string as local midnight (`new Date(iso)` would be UTC). */
function fromISODate(iso: string): Date | undefined {
  const parts = dateParts(iso)
  return parts ? new Date(parts.year, parts.month - 1, parts.day) : undefined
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
  const inputRef = React.useRef<HTMLInputElement>(null)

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
        // The keyed `<Command>` remounts its input: focus the new one.
        requestAnimationFrame(() => inputRef.current?.focus())
      }
    },
    [inputValue, selectedColumn],
  )

  const onTriggerKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>) => {
      const key = event.key.toLowerCase()
      if (
        (key === KEYBOARD_SHORTCUTS.BACKSPACE ||
          key === KEYBOARD_SHORTCUTS.DELETE) &&
        filters.length > 0
      ) {
        event.preventDefault()
        onFilterRemove(filters[filters.length - 1]?.filterId ?? "")
      }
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
                value={filter.joinOperator || JOIN_OPERATORS.AND}
                onValueChange={(value: string | null) =>
                  // The value type allows null (Base UI); skip null and empty
                  value &&
                  onFilterUpdate(filter.filterId, {
                    joinOperator: value as JoinOperator,
                  })
                }
              >
                <SelectTrigger
                  size="sm"
                  className="w-20 text-xs font-medium uppercase"
                >
                  <SelectValue placeholder={filter.joinOperator || "and"} />
                </SelectTrigger>
                <SelectContent>
                  {dataTableConfig.joinOperators.map(operator => (
                    <SelectItem
                      key={operator}
                      value={operator}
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
            title="Clear all filters"
            variant="outline"
            size="icon"
            className="size-8"
            onClick={onFiltersReset}
          >
            <X />
          </Button>
        )}
        <Popover
          open={open}
          onOpenChange={onOpenChange}
          // UI SDK renders popups in place: in a table header or cell the
          // content would take the cell's styles, so it goes to the body.
          container={typeof document === "undefined" ? null : document.body}
        >
          <PopoverTrigger
            render={
              <Button
                aria-label="Open filter command menu"
                title="Add filter (Press F)"
                variant="outline"
                size="sm"
                ref={triggerRef}
                onKeyDown={onTriggerKeyDown}
              />
            }
          >
            <ListFilter />
            Add filter
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="w-fit max-w-(--available-width) p-0 data-closed:fill-mode-forwards"
          >
            <Command
              // A fresh command per step: UI SDK keeps the value list
              // filtered by the field search typed before it.
              key={selectedColumn?.id ?? ""}
              loop
              query={inputValue}
              onQueryChange={setInputValue}
            >
              <CommandInput
                aria-label={
                  selectedColumn
                    ? (selectedColumn.columnDef.meta?.label ??
                      selectedColumn.id)
                    : "Search fields..."
                }
                ref={inputRef}
                placeholder={
                  selectedColumn
                    ? (selectedColumn.columnDef.meta?.label ??
                      selectedColumn.id)
                    : "Search fields..."
                }
                onKeyDown={onInputKeyDown}
              />
              <CommandList>
                {selectedColumn ? (
                  <>
                    {resolveInlineOptions(
                      selectedColumn,
                      precomputedOptions?.[selectedColumn.id],
                      mergeStrategy,
                    )?.length && <CommandEmpty>No options found.</CommandEmpty>}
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
                  </>
                ) : (
                  <>
                    <CommandEmpty>No fields found.</CommandEmpty>
                    <CommandGroup>
                      {columns.map(column => (
                        <CommandItem
                          key={column.id}
                          value={column.id}
                          keywords={[column.id]}
                          onSelect={() => {
                            setSelectedColumn(column)
                            setInputValue("")
                            requestAnimationFrame(() => {
                              inputRef.current?.focus()
                            })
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
                  </>
                )}
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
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

  const operatorListboxId = `${filterItemId}-operator-listbox`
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
      <Popover
        open={showFieldSelector}
        onOpenChange={setShowFieldSelector}
        // UI SDK renders popups in place: in a table header or cell the
        // content would take the cell's styles, so it goes to the body.
        container={typeof document === "undefined" ? null : document.body}
      >
        <PopoverTrigger
          render={
            <Button
              title="Change field"
              variant="ghost"
              size="sm"
              className="rounded-none rounded-l-md border border-r-0 border-input font-normal dark:bg-input/30"
            />
          }
        >
          {columnMeta?.icon && (
            <columnMeta.icon className="text-muted-foreground" />
          )}
          {columnMeta?.label ?? column.id}
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-48 p-0 data-closed:fill-mode-forwards"
        >
          <Command loop>
            <CommandInput
              aria-label="Search fields..."
              placeholder="Search fields..."
            />
            <CommandList>
              <CommandEmpty>No fields found.</CommandEmpty>
              <CommandGroup>
                {columns.map(column => (
                  <CommandItem
                    key={column.id}
                    value={column.id}
                    keywords={[column.id]}
                    onSelect={() => {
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
        </PopoverContent>
      </Popover>
      <Select
        open={showOperatorSelector}
        onOpenChange={setShowOperatorSelector}
        value={filter.operator}
        // The closed trigger reads its label from `items`.
        items={filterOperators}
        onValueChange={(value: string | null) => {
          // The value type allows null (Base UI); skip null and empty
          if (!value) return
          const operator = value as FilterOperator
          onFilterUpdate(filter.filterId, {
            operator,
            value: getCompatibleFilterValueForOperator(operator, filter.value),
          })
        }}
      >
        <SelectTrigger
          title="Change operator"
          aria-controls={operatorListboxId}
          size="sm"
          className="rounded-none border-r-0 px-2.5 lowercase shadow-none [&_svg]:hidden"
        >
          <SelectValue placeholder={filter.operator} />
        </SelectTrigger>
        <SelectContent id={operatorListboxId}>
          {filterOperators.map(operator => (
            <SelectItem
              key={operator.value}
              className="lowercase"
              value={operator.value}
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
        title={`Remove ${columnMeta?.label ?? column.id} filter`}
        variant="ghost"
        size="sm"
        className="h-full rounded-none rounded-r-md border border-l-0 border-input px-1.5 font-normal dark:bg-input/30"
        onClick={() => onFilterRemove(filter.filterId)}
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
          <CommandItem
            value="true"
            keywords={["true"]}
            onSelect={() => onSelect("true")}
          >
            True
            <span data-slot="command-shortcut" hidden />
          </CommandItem>
          <CommandItem
            value="false"
            keywords={["false"]}
            onSelect={() => onSelect("false")}
          >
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
                value={option.value}
                keywords={[option.value]}
                onSelect={() => onSelect(option.value)}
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
        <Calendar
          mode="single"
          captionLayout="dropdown"
          deselectable
          value={value ? (toISODate(new Date(value)) ?? null) : null}
          onValueChange={value => {
            const date =
              typeof value === "string" ? fromISODate(value) : undefined
            onSelect(date?.getTime().toString() ?? "")
          }}
        />
      )

    default: {
      const isEmpty = !value.trim()

      return (
        <CommandGroup>
          <CommandItem
            value={value}
            keywords={[value]}
            onSelect={() => onSelect(value)}
            disabled={isEmpty}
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
      const inputListboxId = `${inputId}-listbox`

      return (
        <Select
          open={showValueSelector}
          onOpenChange={setShowValueSelector}
          value={String(filter.value ?? "") || null}
          onValueChange={(value: string | null) =>
            // The value type allows null (Base UI); skip null and empty
            value && onFilterUpdate(filter.filterId, { value })
          }
          // The closed trigger reads its label from `items`; UI SDK's is a
          // mutable list, so copy the readonly config.
          items={[...dataTableConfig.booleanValues]}
        >
          <SelectTrigger
            id={inputId}
            aria-controls={inputListboxId}
            className="rounded-none bg-transparent px-1.5 py-0.5 [&_svg]:hidden"
          >
            <SelectValue placeholder="Select a value..." />
          </SelectTrigger>
          <SelectContent id={inputListboxId}>
            {dataTableConfig.booleanValues.map(option => (
              <SelectItem key={option.value} value={option.value}>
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
                id={inputId}
                aria-controls={inputListboxId}
                variant="ghost"
                size="sm"
                className="h-full min-w-16 rounded-none border border-input px-1.5 font-normal dark:bg-input/30"
              />
            }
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
          </PopoverTrigger>
          <PopoverContent
            id={inputListboxId}
            align="start"
            className="w-48 p-0 data-closed:fill-mode-forwards"
          >
            <Command>
              <CommandInput
                aria-label="Search options..."
                placeholder="Search options..."
              />
              <CommandList>
                <CommandEmpty>No options found.</CommandEmpty>
                <CommandGroup>
                  {options.map((option: Option) => (
                    <CommandItem
                      key={option.value}
                      value={option.value}
                      keywords={[option.value]}
                      onSelect={() => {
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
          </PopoverContent>
        </Popover>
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
                id={inputId}
                aria-controls={inputListboxId}
                variant="ghost"
                size="sm"
                className={cn(
                  "h-full rounded-none border border-input px-1.5 font-normal dark:bg-input/30",
                  !filter.value && "text-muted-foreground",
                )}
              />
            }
          >
            <CalendarIcon className="size-3.5" />
            <span className="truncate">{displayValue}</span>
          </PopoverTrigger>
          <PopoverContent
            id={inputListboxId}
            align="start"
            className="w-auto p-0 data-closed:fill-mode-forwards"
          >
            {filter.operator === FILTER_OPERATORS.BETWEEN ? (
              <Calendar
                mode={FILTER_VARIANTS.RANGE}
                captionLayout="dropdown"
                value={
                  dateValue.length === 2
                    ? [
                        toISODate(new Date(Number(dateValue[0]))) ?? "",
                        toISODate(new Date(Number(dateValue[1]))) ?? "",
                      ]
                    : null
                }
                // UI SDK reports a range only once both ends are picked.
                onValueChange={value => {
                  const [from, to] = Array.isArray(value)
                    ? value.map(fromISODate)
                    : []
                  onFilterUpdate(filter.filterId, {
                    value:
                      from && to
                        ? [from.getTime().toString(), to.getTime().toString()]
                        : [],
                  })
                }}
              />
            ) : (
              <Calendar
                mode="single"
                captionLayout="dropdown"
                deselectable
                value={
                  dateValue[0]
                    ? (toISODate(new Date(Number(dateValue[0]))) ?? null)
                    : null
                }
                onValueChange={value => {
                  const date =
                    typeof value === "string" ? fromISODate(value) : undefined
                  onFilterUpdate(filter.filterId, {
                    value: (date?.getTime() ?? "").toString(),
                  })
                }}
              />
            )}
          </PopoverContent>
        </Popover>
      )
    }

    default:
      return null
  }
}
