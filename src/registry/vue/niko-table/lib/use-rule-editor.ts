/** What the filter menu and the inline filter share: their rules, and edits. */
import {
  computed,
  inject,
  nextTick,
  provide,
  ref,
  type InjectionKey,
  type Ref,
  type WritableComputedRef,
} from "vue"
import type { RowData } from "@tanstack/vue-table"
import type {
  DataTableColumn,
  DataTableInstance,
  ExtendedColumnFilter,
  Option,
  RuleEditorProps,
} from "../types"
import {
  FILTER_VARIANTS,
  JOIN_OPERATORS,
  KEYBOARD_SHORTCUTS,
} from "./constants"
import {
  createFilterId,
  expandMergedEqualityFilters,
  getDefaultFilterOperator,
} from "./data-table"
import { facetedOptions } from "./faceted-options"
import { formatLabel } from "./format"
import { useFilterRules } from "./use-filter-rules"
import { useKeyboardShortcuts } from "./use-keyboard-shortcuts"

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

export interface RuleEditor<TData extends RowData> {
  table: () => DataTableInstance<TData>
  /** The columns that can be filtered. */
  columns: Readonly<Ref<DataTableColumn<TData>[]>>
  rules: WritableComputedRef<Rule<TData>[]>
  update: (rule: Rule<TData>, change: Partial<Rule<TData>>) => void
  remove: (rule: Rule<TData> | undefined) => void
  /** The choices for a select column. Read it in a `computed`: it walks rows. */
  optionsFor: (columnId: string) => Option[]
  /** A picked value as its option, without a walk over the rows. */
  optionOf: (columnId: string, value: string) => Option
}

// The context is generic, an injection key is not: `useRuleEditor<TData>()`
// puts the row type back.
const ruleEditorKey: InjectionKey<RuleEditor<RowData>> = Symbol(
  "niko-table-rule-editor",
)

/** The rule editor around this component. */
export function useRuleEditor<TData extends RowData>(): RuleEditor<TData> {
  const editor = inject(ruleEditorKey, undefined)
  if (!editor) {
    throw new Error(
      "useRuleEditor must be used within TableFilterMenu or TableInlineFilter",
    )
  }
  return editor as unknown as RuleEditor<TData>
}

/**
 * Keeps the rules of a filter menu, and hands them to the pieces in it. F
 * opens the menu (`open`), Shift+F removes the last rule.
 */
export function provideRuleEditor<TData extends RowData>(
  props: RuleEditorProps<TData> & { table: DataTableInstance<TData> },
  emit: (filters: Rule<TData>[]) => void,
  {
    addButton,
    splitPicks = false,
  }: {
    /** Gets the focus when a rule goes away. */
    addButton: Readonly<Ref<{ $el: HTMLElement } | null>>
    /** One rule per picked value. */
    splitPicks?: boolean
  },
) {
  const stored = useFilterRules(
    () => props.table,
    () => props.filters,
    emit,
  )
  const rules = computed({
    get: () =>
      splitPicks ? expandMergedEqualityFilters(stored.value) : stored.value,
    set: next => (stored.value = next),
  })
  const columns = computed(() =>
    props.table.getAllLeafColumns().filter(column => column.getCanFilter()),
  )
  const open = ref(false)

  function update(rule: Rule<TData>, change: Partial<Rule<TData>>) {
    rules.value = rules.value.map(other =>
      other.filterId === rule.filterId ? { ...other, ...change } : other,
    )
  }
  async function remove(rule: Rule<TData> | undefined) {
    if (!rule) return
    rules.value = rules.value.filter(
      ({ filterId }) => filterId !== rule.filterId,
    )
    await nextTick()
    addButton.value?.$el.focus()
  }
  function reset() {
    rules.value = []
    // Every filter, also one no rule can show. An app that binds the rules
    // decides about those itself.
    if (!props.filters) props.table.setColumnFilters([])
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
      onTrigger: () => (open.value = !open.value),
    },
    {
      key: KEYBOARD_SHORTCUTS.FILTER_REMOVE,
      requireShift: true,
      onTrigger: () => remove(rules.value.at(-1)),
      condition: () => rules.value.length > 0,
    },
  ])

  const editor: RuleEditor<TData> = {
    table: () => props.table,
    columns,
    rules,
    update,
    remove,
    optionsFor,
    optionOf,
  }
  provide(ruleEditorKey, editor as unknown as RuleEditor<RowData>)
  return { rules, columns, open, remove, reset }
}
