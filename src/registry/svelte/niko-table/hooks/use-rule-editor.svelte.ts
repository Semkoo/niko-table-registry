/** What the filter menu and the inline filter share: their rules, and edits. */
import { getContext, setContext, tick, untrack } from "svelte"
import type { RowData } from "@tanstack/svelte-table"
import type {
  DataTableColumn,
  DataTableInstance,
  ExtendedColumnFilter,
  Option,
  RuleEditorProps,
} from "../types.js"
import {
  FILTER_VARIANTS,
  JOIN_OPERATORS,
  KEYBOARD_SHORTCUTS,
} from "../lib/constants.js"
import {
  createFilterId,
  expandMergedEqualityFilters,
  getDefaultFilterOperator,
} from "../lib/data-table.js"
import { facetedOptions } from "../lib/faceted-options.js"
import { formatLabel } from "../lib/format.js"
import { useFilterRules } from "./use-filter-rules.svelte.js"
import { useKeyboardShortcuts } from "./use-keyboard-shortcuts.js"

type Rule<TData> = ExtendedColumnFilter<TData>

/** A rule on this column with its default operator, and no value yet. */
export function emptyRule<TData extends RowData>(
  column: DataTableColumn<TData>,
): Omit<Rule<TData>, "filterId"> {
  const variant = column.columnDef.meta?.variant ?? FILTER_VARIANTS.TEXT
  return {
    id: column.id as Extract<keyof TData, string>,
    value: "",
    variant,
    operator: getDefaultFilterOperator(variant),
    joinOperator: JOIN_OPERATORS.AND,
  }
}

/** The rules with a new one at the end, under an id no other rule has. */
export function withNewRule<TData extends RowData>(
  rules: Rule<TData>[],
  column: DataTableColumn<TData>,
  value = "",
): Rule<TData>[] {
  const rule = emptyRule(column)
  if (value) {
    rule.value = rule.variant === FILTER_VARIANTS.MULTI_SELECT ? [value] : value
  }
  // The first free index: after a removal, the length can name a live rule.
  let index = rules.length
  let filterId = createFilterId(rule, index)
  while (rules.some(other => other.filterId === filterId)) {
    filterId = createFilterId(rule, ++index)
  }
  return [...rules, { ...rule, filterId }]
}

/**
 * Rules in a new order, with their and/or adjusted: two rules now next to each
 * other are joined by "or" when an "or" was anywhere between them before.
 */
export function reorderRules<TData>(
  before: Rule<TData>[],
  after: Rule<TData>[],
): Rule<TData>[] {
  const placeOf = new Map(before.map((rule, i) => [rule.filterId, i]))
  const place = (rule: Rule<TData> | undefined) =>
    placeOf.get(rule?.filterId ?? "") ?? 0
  return after.map((rule, i) => {
    const places = [place(rule), place(after[i - 1])]
    const hadOr = before
      .slice(Math.min(...places) + 1, Math.max(...places) + 1)
      .some(({ joinOperator }) => joinOperator === JOIN_OPERATORS.OR)
    const joinOperator = i > 0 && hadOr ? JOIN_OPERATORS.OR : JOIN_OPERATORS.AND
    return { ...rule, joinOperator }
  })
}

/**
 * Delete or Backspace, and not in a field with text to edit. Without
 * `inEmptyField`, a field keeps them always.
 */
export function isRemoveKey(
  { key, target }: KeyboardEvent,
  inEmptyField = false,
) {
  if (key !== "Delete" && key !== "Backspace") return false
  if (!(target instanceof HTMLInputElement)) return true
  // `badInput`: a "-" in a number field, whose value is empty.
  return inEmptyField && target.value === "" && !target.validity.badInput
}

/** Read a property where you use it: they are getters. */
export interface RuleEditor<TData extends RowData> {
  readonly table: DataTableInstance<TData>
  /** The columns that can be filtered. */
  readonly columns: DataTableColumn<TData>[]
  /** Set it to change them all. */
  rules: Rule<TData>[]
  update: (rule: Rule<TData>, change: Partial<Rule<TData>>) => void
  remove: (rule: Rule<TData> | undefined) => void
  /** The choices for a select column. Read it in a `$derived`: it walks rows. */
  optionsFor: (columnId: string) => Option[]
  /** A picked value as its option, without a walk over the rows. */
  optionOf: (columnId: string, value: string) => Option
}

const ruleEditorKey = Symbol("niko-table-rule-editor")

/** The rule editor around this component. */
export function useRuleEditor<TData extends RowData>(): RuleEditor<TData> {
  const editor = getContext<RuleEditor<TData> | undefined>(ruleEditorKey)
  if (!editor) {
    throw new Error(
      "useRuleEditor must be used within TableFilterMenu or TableInlineFilter",
    )
  }
  return editor
}

/**
 * Keeps the rules of a filter menu, and hands them to the pieces in it. F
 * opens the menu (`open`), Shift+F removes the last rule.
 */
export function provideRuleEditor<TData extends RowData>(
  from: () => RuleEditorProps<TData> & { table: DataTableInstance<TData> },
  {
    onFilters,
    addButton,
    splitPicks = false,
  }: {
    /** Sets the piece's `bind:filters`. */
    onFilters: (filters: Rule<TData>[]) => void
    /** Gets the focus when a rule goes away. */
    addButton: () => HTMLElement | null
    /** One rule per picked value. */
    splitPicks?: boolean
  },
) {
  const props = $derived(from())
  // At the start only: without a `bind:`, the prop keeps what the menu sets.
  const isGiven = untrack(() => props.filters !== undefined)
  const stored = useFilterRules(
    () => props.table,
    () => props.filters,
    onFilters,
  )
  const rules = $derived(
    splitPicks ? expandMergedEqualityFilters(stored.current) : stored.current,
  )
  const columns = $derived(
    props.table.getAllLeafColumns().filter(column => column.getCanFilter()),
  )
  let open = $state(false)

  function update(rule: Rule<TData>, change: Partial<Rule<TData>>) {
    stored.current = rules.map(other =>
      other.filterId === rule.filterId ? { ...other, ...change } : other,
    )
  }
  async function remove(rule: Rule<TData> | undefined) {
    if (!rule) return
    stored.current = rules.filter(({ filterId }) => filterId !== rule.filterId)
    await tick()
    addButton()?.focus()
  }
  function reset() {
    stored.current = []
    // Every filter, also one no rule can show. An app that binds the rules
    // decides about those itself.
    if (!isGiven) props.table.setColumnFilters([])
  }

  function optionsFor(columnId: string) {
    const meta = props.table.getColumn(columnId)?.columnDef.meta
    const own = meta?.options ?? []
    const strategy = meta?.mergeStrategy ?? props.mergeStrategy ?? "preserve"
    if (
      props.autoOptions === false ||
      props.includeColumns?.includes(columnId) === false ||
      props.excludeColumns?.includes(columnId) ||
      (strategy === "preserve" && own.length > 0)
    ) {
      return own
    }
    const found = facetedOptions(props.table, columnId, {
      showCounts: meta?.showCounts ?? props.showCounts,
      dynamicCounts: meta?.dynamicCounts ?? props.dynamicCounts,
      limitToFilteredRows: props.limitToFilteredRows ?? true,
      mergeStrategy: strategy,
    }).slice(0, props.limitPerColumn)
    return found.length > 0 ? found : own
  }
  function optionOf(columnId: string, value: string): Option {
    const meta = props.table.getColumn(columnId)?.columnDef.meta
    const label =
      meta?.formatOptionLabel?.(value) ??
      (meta?.autoOptionsFormat === false ? value : formatLabel(value))
    return (
      meta?.options?.find(option => option.value === value) ?? { value, label }
    )
  }

  useKeyboardShortcuts(() => [
    {
      key: KEYBOARD_SHORTCUTS.FILTER_TOGGLE,
      onTrigger: () => (open = !open),
    },
    {
      key: KEYBOARD_SHORTCUTS.FILTER_REMOVE,
      requireShift: true,
      onTrigger: () => remove(rules.at(-1)),
      condition: () => rules.length > 0,
    },
  ])

  const editor = {
    get table() {
      return props.table
    },
    get columns() {
      return columns
    },
    get rules() {
      return rules
    },
    set rules(next) {
      stored.current = next
    },
    get open() {
      return open
    },
    set open(next) {
      open = next
    },
    update,
    remove,
    reset,
    optionsFor,
    optionOf,
  }
  setContext<RuleEditor<TData>>(ruleEditorKey, editor)
  return editor
}
