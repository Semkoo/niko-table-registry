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
 * Filters from plain language, without the model: what to tell a model about
 * the table (`createFilterPromptRequest`) and how to turn its answer into
 * filter rows (`applyFilterPromptAnswer`). Pure functions.
 *
 * The model reads the filters that are on as plain lines and answers with the
 * columns that change, in the same lines:
 *
 *   brand in Nike | Adidas
 *   price < 100 or rating = 5
 *   stock any
 *
 * Every line must match; `or` gives alternatives within a line; `any` takes a
 * column's filter off. Columns the answer leaves out keep their filters: small
 * models forget lines when they have to copy the whole list.
 * Each column, operator, option, number and date is checked here, and one bad
 * line rejects the answer, so a wrong answer never half-applies.
 */

import type { RowData } from "@tanstack/svelte-table"

import {
  FILTER_OPERATORS,
  FILTER_VARIANTS,
  JOIN_OPERATORS,
} from "./constants.js"
import {
  createFilterId,
  getFilterOperators,
  isValidFilter,
} from "./data-table.js"
import { formatDate } from "./format.js"
import type {
  ExtendedColumnFilter,
  FilterOperator,
  FilterVariant,
  Option,
} from "../types.js"

/* ---------------------------------- Types --------------------------------- */

/** One filterable column, as the model sees it. */
export interface FilterPromptColumn {
  id: string
  label: string
  variant: FilterVariant
  unit?: string
  /** Every value a select column can hold, not only the ones on screen. */
  options?: Option[]
}

export interface FilterPromptMessage {
  role: "system" | "user" | "assistant"
  content: string
}

/** What to send a model: `messages`, in the shape every chat API takes. */
export interface FilterPromptRequest {
  /** What the user typed. */
  prompt: string
  /**
   * Instructions with the table's columns, worked examples as earlier turns,
   * then the filters that are on and what the user typed. The only table data
   * in them is select options and the filters' own values.
   */
  messages: FilterPromptMessage[]
}

export interface FilterPromptResult<TData> {
  status:
    | "applied"
    /** The model understood, but the filters already say that. */
    | "unchanged"
    /** Not something filters can do, or an answer that does not fit the table. */
    | "not-understood"
  /** The table's filters after the change; the same array unless `applied`. */
  filters: ExtendedColumnFilter<TData>[]
}

type Filter<TData> = ExtendedColumnFilter<TData>
/** The part of a filter a condition decides. */
type Condition = Pick<Filter<RowData>, "operator" | "value" | "variant">

/** Above this many options, the model gets some examples and writes the value itself. */
const MAX_LISTED_OPTIONS = 40
/** The rows have no brackets, so ORs are written out; stop before that explodes. */
const MAX_FILTERS = 24

const {
  EMPTY,
  NOT_EMPTY,
  ILIKE,
  NOT_ILIKE,
  IN,
  NOT_IN,
  EQ,
  NEQ,
  BETWEEN,
  LT,
  LTE,
  GT,
  GTE,
} = FILTER_OPERATORS

const isDateVariant = (variant: FilterVariant) =>
  variant === FILTER_VARIANTS.DATE || variant === FILTER_VARIANTS.DATE_RANGE
const isNumberVariant = (variant: FilterVariant) =>
  variant === FILTER_VARIANTS.NUMBER || variant === FILTER_VARIANTS.RANGE
const isSelectVariant = (variant: FilterVariant) =>
  variant === FILTER_VARIANTS.SELECT || variant === FILTER_VARIANTS.MULTI_SELECT
const isValueless = (operator: FilterOperator) =>
  operator === EMPTY || operator === NOT_EMPTY

/* ------------------------------- The request ------------------------------- */

/** How each operator is written. Models also write the words in `parseOperator`. */
const OPERATOR_TEXT: Partial<Record<FilterOperator, string>> = {
  [ILIKE]: "contains",
  [NOT_ILIKE]: "not contains",
  [EQ]: "=",
  [NEQ]: "!=",
  [IN]: "in",
  [NOT_IN]: "not in",
  [LT]: "<",
  [LTE]: "<=",
  [GT]: ">",
  [GTE]: ">=",
  [BETWEEN]: "between",
  [EMPTY]: "is empty",
  [NOT_EMPTY]: "is not empty",
}

/** Quote text that would read as part of the syntax. */
const quoteIfNeeded = (text: string) =>
  /[|"]|\b(or|and)\b/i.test(text) ? `"${text.replace(/"/g, "'")}"` : text

/** One filter as a line for the model. */
function writeCondition<TData>(
  filter: Filter<TData>,
  column: FilterPromptColumn | undefined,
): string {
  const isSelect = isSelectVariant(filter.variant)
  // Selects are always lists: one shape for "Nike" and "Nike or Adidas".
  const operator =
    isSelect && filter.operator === EQ
      ? IN
      : isSelect && filter.operator === NEQ
        ? NOT_IN
        : filter.operator
  const values = (
    Array.isArray(filter.value) ? filter.value : [filter.value]
  ).map(value => {
    if (isDateVariant(filter.variant)) {
      const date = new Date(Number(value))
      return Number.isNaN(date.getTime()) ? value : toIsoDay(date)
    }
    return quoteIfNeeded(labelOf(value, column))
  })
  return [
    filter.id,
    OPERATOR_TEXT[operator] ?? operator,
    isValueless(operator)
      ? ""
      : values.join(operator === BETWEEN ? " and " : " | "),
  ]
    .join(" ")
    .trim()
}

const labelOf = (value: string, column: FilterPromptColumn | undefined) =>
  column?.options?.find(option => option.value === value)?.label ?? value

const RULES = `You edit the filters of a table. You get the filters that are on and a request. Write only the filters the request adds or changes, one per line, and nothing else.

- A line replaces the filter that column has now. To add a choice, write the old choices and the new one.
- To remove a column's filter, write the column and "any".
- Filters you do not write stay on.
- Every line must match. Use "or" inside a line only for alternatives on different columns.
- Numbers: "under" and "less than" are <, "at most" and "up to" are <=, "over" and "more than" are >, "at least" is >=.
- Write "clear" when the user wants no filters. To start over, write "clear" and then the new filters.
- Write "none" when the request is not a filter: sorting, top 10, averages, totals, questions, chat, or a column that is not in the table.`

function describeColumn({
  id,
  label,
  variant,
  unit,
  options,
}: FilterPromptColumn) {
  const labels = options
    ?.slice(0, MAX_LISTED_OPTIONS)
    .map(option => quoteIfNeeded(option.label))
  const kind = isSelectVariant(variant)
    ? `one of ${labels?.join(" | ") ?? "its values"}${(options?.length ?? 0) > MAX_LISTED_OPTIONS ? " | ..." : ""}`
    : variant === FILTER_VARIANTS.BOOLEAN
      ? "yes or no"
      : isNumberVariant(variant)
        ? `number${unit ? ` in ${unit}` : ""}`
        : isDateVariant(variant)
          ? "date"
          : "text"
  const name = label.toLowerCase() === id.toLowerCase() ? "" : ` (${label})`
  return `${id}${name}: ${kind}`
}

/**
 * Worked examples in the table's own columns, as earlier turns of the chat: a
 * small model copies examples far better than it follows rules. They move
 * through the columns, so it does not learn to prefer the first one.
 */
function createExamples(columns: FilterPromptColumn[]): FilterPromptMessage[] {
  const messages: FilterPromptMessage[] = []
  const example = (on: string[], request: string, after: string[]) =>
    messages.push(
      { role: "user", content: writeRequest(on, request.toLowerCase()) },
      { role: "assistant", content: after.join("\n") },
    )

  const choices = columns.filter(
    c => isSelectVariant(c.variant) && (c.options?.length ?? 0) > 2,
  )
  const numbers = columns.filter(c => isNumberVariant(c.variant))
  const date = columns.find(c => isDateVariant(c.variant))
  const flag = columns.find(c => c.variant === FILTER_VARIANTS.BOOLEAN)
  const text = columns.find(c => c.variant === FILTER_VARIANTS.TEXT)
  const labels = (column: FilterPromptColumn) =>
    column.options!.slice(0, 3).map(o => quoteIfNeeded(o.label))

  const [number, otherNumber = number] = numbers
  const [first, second = first] = choices
  if (first && second) {
    const [a, b, c] = labels(first)
    const [x, y, z] = labels(second)
    const kept = number ? [`${number.id} < 90`] : []
    example([], `only ${x}`, [`${second.id} in ${x}`])
    example([], `${a} or ${c}`, [`${first.id} in ${a} | ${c}`])
    example([`${second.id} in ${y}`, ...kept], `also ${z}`, [
      `${second.id} in ${y} | ${z}`,
    ])
    example([], `not ${b}`, [`${first.id} not in ${b}`])
    example([], `no ${x} and no ${y}`, [`${second.id} not in ${x} | ${y}`])
    example([`${first.id} in ${a} | ${b}`, ...kept], `hide ${b}`, [
      `${first.id} in ${a}`,
    ])
    if (number && otherNumber) {
      const on = [`${second.id} in ${z}`, `${number.id} < 30`]
      example([on[0]!], `${number.label} under 30`, [on[1]!])
      example([], `${y} and ${z} with ${otherNumber.label} at most 60`, [
        `${second.id} in ${y} | ${z}`,
        `${otherNumber.id} <= 60`,
      ])
      if (first !== second)
        example([], `${b} ${z} over 20`, [
          `${first.id} in ${b}`,
          `${second.id} in ${z}`,
          `${number.id} > 20`,
        ])
      example(on, "make it 40", [`${number.id} < 40`])
      example(on, `remove the ${number.label} filter`, [`${number.id} any`])
      example(on, `any ${second.label}`, [`${second.id} any`])
      example(on, "clear everything", ["clear"])
      example(on, `start again with ${a}`, ["clear", `${first.id} in ${a}`])
      example([], `${x} or ${otherNumber.label} at least 70`, [
        `${second.id} in ${x} or ${otherNumber.id} >= 70`,
      ])
    }
  }
  if (number)
    example([], `${number.label} from 10 to 25`, [
      `${number.id} between 10 and 25`,
    ])
  if (flag) {
    example([], `not ${flag.label}`, [`${flag.id} = no`])
    if (number) example([`${number.id} > 55`], flag.label, [`${flag.id} = yes`])
  }
  if (text) {
    const on = first ? [`${first.id} in ${labels(first)[1]}`] : []
    example(on, "find anna", [`${text.id} contains anna`])
    example([], `without a ${text.label}`, [`${text.id} is empty`])
  }
  if (date) {
    example([], `${date.label} in the last 10 days`, [
      `${date.id} >= 10 days ago`,
    ])
    const on = number ? [`${number.id} >= 15`] : []
    example(on, `${date.label} last week`, [`${date.id} = last week`])
    example([], `${date.label} in 2022`, [`${date.id} = 2022`])
    example([], `${date.label} before 2023`, [`${date.id} < 2023`])
    example([], `${date.label} after may 2023`, [`${date.id} > 2023-05`])
  }
  const last = otherNumber ?? columns[0]
  if (last) example([], `highest ${last.label} first`, ["none"])
  example([], "how are you?", ["none"])
  return messages
}

const writeRequest = (on: string[], request: string) =>
  `Filters:\n${on.join("\n") || "(empty)"}\nRequest: ${request}`

/** What to send to a model: instructions, the table's shape and the request. */
export function createFilterPromptRequest<TData extends RowData>({
  prompt,
  columns,
  filters,
  today,
}: {
  prompt: string
  columns: FilterPromptColumn[]
  filters: Filter<TData>[]
  today: Date
}): FilterPromptRequest {
  const system = [
    RULES,
    `Today is ${toIsoDay(today)}.`,
    `Columns:\n${columns.map(describeColumn).join("\n")}`,
  ].join("\n\n")
  const user = writeRequest(writeLines(filters, columns), prompt.trim())
  return {
    prompt,
    messages: [
      { role: "system", content: system },
      ...createExamples(columns),
      { role: "user", content: user },
    ],
  }
}

/* ------------------------------ AND / OR logic ------------------------------ */

/** Filter rows read like SQL: OR starts a new group, AND binds tighter. */
function toGroups<TData>(filters: Filter<TData>[]): Filter<TData>[][] {
  const groups: Filter<TData>[][] = []
  filters.forEach((filter, index) => {
    if (index === 0 || filter.joinOperator === JOIN_OPERATORS.OR)
      groups.push([filter])
    else groups.at(-1)!.push(filter)
  })
  return groups
}

const conditionKey = <TData>({ id, operator, value }: Filter<TData>) =>
  JSON.stringify([id, operator, value])

/**
 * Turn "all of these, each with alternatives" into "any of these, each with
 * conditions", or back: the same step both ways. The model's lines are the
 * first, the table's rows the second. Repeats and groups another group already
 * covers are dropped, so there and back gives the same filters. `null` when
 * the result would be too long to read.
 */
function distribute<TData>(
  groups: Filter<TData>[][],
): Filter<TData>[][] | null {
  let result: Map<string, Filter<TData>>[] = [new Map()]
  for (const group of groups) {
    const next = result.flatMap(old =>
      group.map(f => new Map(old).set(conditionKey(f), f)),
    )
    result = next.filter((candidate, index) =>
      next.every((other, otherIndex) => {
        if (other === candidate || other.size > candidate.size) return true
        const covered = [...other.keys()].every(key => candidate.has(key))
        // Of two equal groups the first stays.
        return !covered || (other.size === candidate.size && otherIndex > index)
      }),
    )
    if (result.reduce((sum, g) => sum + g.size, 0) > MAX_FILTERS) return null
  }
  return result.map(group => [...group.values()])
}

/** The filters that are on, as the model's lines. */
function writeLines<TData>(
  filters: Filter<TData>[],
  columns: FilterPromptColumn[],
): string[] {
  const groups = toGroups(filters.filter(isValidFilter))
  if (groups.length === 0) return []
  return (distribute(groups) ?? []).map(line =>
    line
      .map(f =>
        writeCondition(
          f,
          columns.find(c => c.id === f.id),
        ),
      )
      .join(" or "),
  )
}

/* ---------------------------------- Dates ---------------------------------- */

type NamedPeriod =
  | "today"
  | "yesterday"
  | "this week"
  | "last week"
  | "this month"
  | "last month"
  | "this year"
  | "last year"

const AGO = /^(\d{1,4}) (day|week|month|year)s? ago$/

const pad = (value: number) => String(value).padStart(2, "0")
const toIsoDay = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

const MONTHS =
  "january february march april may june july august september october november december".split(
    " ",
  )

/** First and last local day (both at midnight) of a period, or null. */
function resolvePeriod(text: string, today: Date): [Date, Date] | null {
  const value = text.trim().toLowerCase()
  const y = today.getFullYear()
  const m = today.getMonth()
  const d = today.getDate()
  const day = (yy: number, mm: number, dd: number) => new Date(yy, mm, dd)
  const month = (yy: number, mm: number): [Date, Date] => [
    day(yy, mm, 1),
    day(yy, mm + 1, 0),
  ]

  const ago = AGO.exec(value)
  if (ago) {
    const n = Number(ago[1])
    // Day 0 of the next month is the last of this one: "1 month ago" on the
    // 31st is the last day of a shorter month, never a day in the one after.
    const back = (months: number) =>
      day(y, m - months, Math.min(d, day(y, m - months + 1, 0).getDate()))
    const date = {
      day: () => day(y, m, d - n),
      week: () => day(y, m, d - n * 7),
      month: () => back(n),
      year: () => back(n * 12),
    }[ago[2] as "day" | "week" | "month" | "year"]()
    return [date, date]
  }

  const iso = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(value)
  if (iso) {
    const yy = Number(iso[1])
    if (!iso[2]) return [day(yy, 0, 1), day(yy, 11, 31)]
    const mm = Number(iso[2]) - 1
    if (mm < 0 || mm > 11) return null
    if (!iso[3]) return month(yy, mm)
    const date = day(yy, mm, Number(iso[3]))
    // 2024-02-31 would roll over into March.
    return date.getMonth() === mm && Number(iso[3]) > 0 ? [date, date] : null
  }

  // "november": the last one that has begun. "november 2025": that one.
  const named = /^([a-z]{3,9})\.?(?: (\d{4}))?$/.exec(value)
  const mm = named ? MONTHS.findIndex(name => name.startsWith(named[1]!)) : -1
  if (named && mm >= 0)
    return month(named[2] ? Number(named[2]) : mm > m ? y - 1 : y, mm)

  // Weeks start on Monday.
  const monday = d - ((today.getDay() + 6) % 7)
  switch (value as NamedPeriod) {
    case "today":
      return [day(y, m, d), day(y, m, d)]
    case "yesterday":
      return [day(y, m, d - 1), day(y, m, d - 1)]
    case "this week":
      return [day(y, m, monday), day(y, m, monday + 6)]
    case "last week":
      return [day(y, m, monday - 7), day(y, m, monday - 1)]
    case "this month":
      return month(y, m)
    case "last month":
      return month(y, m - 1)
    case "this year":
      return [day(y, 0, 1), day(y, 11, 31)]
    case "last year":
      return [day(y - 1, 0, 1), day(y - 1, 11, 31)]
    default:
      return null
  }
}

/** Timestamps as text: the only date value the date pickers can show. */
const stamp = (date: Date) => String(date.getTime())

function dateFilter(
  operator: FilterOperator,
  values: unknown[],
  today: Date,
): Pick<ExtendedColumnFilter<RowData>, "operator" | "value"> | null {
  const periods = values.map(value =>
    typeof value === "string" ? resolvePeriod(value, today) : null,
  )
  if (periods.some(period => !period)) return null
  const [first, second] = periods as [Date, Date][]
  if (operator === BETWEEN) {
    if (!first || !second) return null
    const [low, high] =
      first[0] <= second[0] ? [first, second] : [second, first]
    return { operator, value: [stamp(low[0]), stamp(high[1])] }
  }
  if (!first || second) return null
  const [start, end] = first
  const oneDay = start.getTime() === end.getTime()
  if (operator === EQ && !oneDay)
    return { operator: BETWEEN, value: [stamp(start), stamp(end)] }
  // "Not in March" has no single filter; better to skip than to filter wrong.
  if (operator === NEQ && !oneDay) return null
  // "After 2023" starts in 2024, "up to 2023" includes its last day.
  const edge = operator === GT || operator === LTE ? end : start
  return { operator, value: stamp(edge) }
}

/* --------------------------------- The answer -------------------------------- */

const OPERATOR_WORDS: [RegExp, FilterOperator][] = [
  [/^(is not empty|not empty)$/, NOT_EMPTY],
  [/^(is empty|empty)$/, EMPTY],
  [/^(not contains|does not contain)$/, NOT_ILIKE],
  [/^(contains|like|ilike)$/, ILIKE],
  [/^(not in)$/, NOT_IN],
  [/^(in)$/, IN],
  [/^(between)$/, BETWEEN],
  [/^(!=|<>|is not)$/, NEQ],
  [/^(<=)$/, LTE],
  [/^(>=)$/, GTE],
  [/^(=|==|is)$/, EQ],
  [/^(<|before)$/, LT],
  [/^(>|after|since)$/, GT],
]
const OPERATOR_PATTERN =
  /^(is not empty|not empty|is empty|empty|does not contain|not contains|contains|ilike|like|not in|in|between|is not|is|before|after|since)(?=\s|$|")|^(!=|<>|<=|>=|==|=|<|>)/i

/** Lowercase letters and digits only: "Home & Garden" and "home-garden" agree. */
const loose = (text: string) =>
  text
    .toLowerCase()
    .replace(/\band\b/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "")

/** Edits between two words, for a typo the model copied ("samsng"). */
function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(
        row[j]! + 1,
        next[j - 1]! + 1,
        row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
    row = next
  }
  return row[b.length]!
}

/** The option a text means: exact, then ignoring case and symbols, then one clear typo. */
function findOption(options: Option[], text: string): string | undefined {
  const exact = options.find(o => o.label === text || o.value === text)
  if (exact) return exact.value
  const wanted = loose(text)
  if (!wanted) return undefined
  const same = options.find(
    o => loose(o.label) === wanted || loose(o.value) === wanted,
  )
  if (same) return same.value
  // Two short names in a row are not one misspelled name.
  if (/[|,]/.test(text)) return undefined
  const slips = wanted.length < 5 ? 0 : wanted.length < 9 ? 1 : 2
  const close = options.filter(
    o =>
      Math.abs(loose(o.label).length - wanted.length) <= slips &&
      editDistance(loose(o.label), wanted) <= slips,
  )
  return close.length === 1 ? close[0]!.value : undefined
}

const unquote = (text: string) => text.trim().replace(/^(["'])(.*)\1$/, "$2")

/**
 * "$1,200", "80k", "50%" and "10 sq ft" as numbers. At most two words follow
 * the number, with no syntax: more is a condition that was not understood.
 */
function toNumber(text: string): number {
  // No number is this long, and the pattern is slow on very long text.
  if (text.length > 60) return NaN
  const match =
    /^[^\d.|<>=!-]*(-?[\d,]*\.?\d+)\s*(?:([km])(?:illion)?\b)?(?:\s*[^\s\d|<>=!,;:"]+){0,2}$/i.exec(
      unquote(text),
    )
  if (!match) return NaN
  const scale = { k: 1e3, m: 1e6 }[match[2]?.toLowerCase() ?? ""] ?? 1
  return Number(match[1]!.replace(/,/g, "")) * scale
}

/** An operator and its value, checked against the column. `null`: it does not fit. */
function toCondition(
  { variant, options }: FilterPromptColumn,
  operator: FilterOperator,
  text: string,
  today: Date,
): Condition | null {
  if (isValueless(operator)) {
    if (text) return null
    const allowed = getFilterOperators(variant).some(o => o.value === operator)
    return allowed ? { operator, value: "", variant } : null
  }
  if (!text) return null

  if (isSelectVariant(variant)) {
    const isNot =
      operator === NOT_IN || operator === NEQ || operator === NOT_ILIKE
    if (!isNot && operator !== IN && operator !== EQ && operator !== ILIKE)
      return null
    // Without options (a server table with no `meta.options`) keep the text.
    const pick = (label: string) =>
      options?.length ? findOption(options, unquote(label)) : unquote(label)
    const whole = options?.length ? pick(text) : undefined
    const parts = splitOutsideQuotes(text, /\|/)
    const labels = parts.length > 1 ? parts : splitOutsideQuotes(text, /,/)
    const picked = new Set(whole ? [whole] : [])
    // Each label once, and not past a wrong one: a search through thousands of
    // options is slow, and a rambling model repeats itself.
    for (const label of whole ? [] : new Set(labels.map(l => l.trim()))) {
      const found = pick(label)
      if (!found) return null
      picked.add(found)
    }
    const value = [...picked]
    // One pick on a single-select column is the menu's plain "is" / "is not".
    return variant === FILTER_VARIANTS.SELECT && value.length === 1
      ? { operator: isNot ? NEQ : EQ, value: value[0]!, variant }
      : {
          operator: isNot ? NOT_IN : IN,
          value,
          variant: FILTER_VARIANTS.MULTI_SELECT,
        }
  }

  // "in" with one value on any other column is a plain "is".
  const plain = operator === IN ? EQ : operator === NOT_IN ? NEQ : operator
  if (!getFilterOperators(variant).some(o => o.value === plain)) return null
  const values =
    plain === BETWEEN
      ? text.split(/\sand\s|\||\sto\s/i).map(unquote)
      : [unquote(text)]
  if (plain === BETWEEN && values.length !== 2) return null

  if (isDateVariant(variant)) {
    const date = dateFilter(plain, values, today)
    return date && { ...date, variant }
  }
  if (isNumberVariant(variant)) {
    const numbers = values.map(toNumber)
    if (numbers.some(n => !Number.isFinite(n))) return null
    numbers.sort((a, b) => a - b)
    const value = numbers.map(String)
    return {
      operator: plain,
      value: plain === BETWEEN ? value : value[0]!,
      variant,
    }
  }
  if (variant === FILTER_VARIANTS.BOOLEAN) {
    const yes = /^(yes|true)$/i.test(values[0]!)
    if (!yes && !/^(no|false)$/i.test(values[0]!)) return null
    return { operator: plain, value: String(yes), variant }
  }
  return { operator: plain, value: values[0]!, variant }
}

/**
 * The text with `_` for everything in quotes. A single quote opens only at the
 * start of a word and closes only at the end of one: "men's" and "boys' shoes"
 * hold apostrophes. Reads the text once, however many quotes stay open.
 */
function maskQuoted(text: string): string {
  const isEdge = (at: number) => !text[at] || /[\s|,]/.test(text[at])
  let masked = ""
  let from = 0
  let hasClosing = true
  for (let at = 0; at < text.length; at++) {
    let end = -1
    if (text[at] === '"') {
      end = text.indexOf('"', at + 1)
      if (end < 0) end = text.length - 1
    } else if (text[at] === "'" && hasClosing && isEdge(at - 1)) {
      do end = text.indexOf("'", (end < 0 ? at : end) + 1)
      while (end >= 0 && !isEdge(end + 1))
      hasClosing = end >= 0
    }
    if (end < 0) continue
    masked += text.slice(from, at) + "_".repeat(end + 1 - at)
    from = end + 1
    at = end
  }
  return masked + text.slice(from)
}

/** Split outside quotes. */
function splitOutsideQuotes(text: string, separator: RegExp): string[] {
  // Same length, so what is found here has the same place in the text.
  const masked = maskQuoted(text)
  const parts: string[] = []
  let from = 0
  for (const match of masked.matchAll(new RegExp(separator, "gi"))) {
    parts.push(text.slice(from, match.index))
    from = match.index + match[0].length
  }
  return [...parts, text.slice(from)]
}

interface ParsedCondition {
  column: FilterPromptColumn
  operator: FilterOperator
  value: string
}

/**
 * Is a part that names no column still written as a condition ("color = red")?
 * It is on a column the table lacks, not a value. With options, the value has
 * to be one of them anyway, and an option can be "Made in Italy".
 */
const isUnknownCondition = ({ column }: ParsedCondition, part: string) =>
  !column.options?.length &&
  /[<>=]|\s(is|in|contains|contain|like|ilike|between|before|after|since|empty)(\s|$)/i.test(
    // Single quotes only around the whole value: "men's" has one too.
    part.replace(/"[^"]*"|^\s*'[^']*'\s*$/g, ""),
  )

/**
 * The conditions in one alternative. `|` separates values, but models also
 * write "brand in Sony | brand in Dell" and "brand in Sony | price < 20", so a
 * part that is a condition of its own is one. A part with no column belongs to
 * the condition before it: "brand in Nike or Adidas". `null`: no condition.
 */
function readConditions(
  text: string,
  parse: (text: string) => ParsedCondition | null,
  before: ParsedCondition | undefined,
): ParsedCondition[] | null {
  const conditions: ParsedCondition[] = []
  for (const raw of splitOutsideQuotes(text, /\|/)) {
    const part = raw.trim()
    const parsed = parse(part)
    const last = conditions.at(-1)
    if (parsed && last?.column === parsed.column && isSameList(last, parsed))
      last.value += ` | ${parsed.value}`
    else if (parsed) conditions.push(parsed)
    else {
      const owner = last ?? before
      if (!owner || isUnknownCondition(owner, part)) return null
      if (last) last.value += ` | ${part}`
      else conditions.push({ ...owner, value: part })
    }
  }
  return conditions
}

const isSameList = (a: ParsedCondition, b: ParsedCondition) =>
  isSelectVariant(a.column.variant) && a.operator === b.operator

/** Reads "<column> any": the column whose filter goes. */
function readRemoval(line: string, columns: FilterPromptColumn[]) {
  // From the end: one pattern for the whole line takes minutes on many spaces.
  if (!/\sany$/i.test(line)) return undefined
  const start = line.slice(0, -"any".length).trimEnd()
  const link = /.(=|:|\bis|\bin)$/i.exec(start)?.[1]
  const name = loose(link ? start.slice(0, -link.length) : start)
  const column = columns.find(
    c => loose(c.id) === name || loose(c.label) === name,
  )
  // A choice can be called "Any": "brand in Any" picks it, "brand any" does not.
  return link && column?.options?.some(o => loose(o.label) === "any")
    ? undefined
    : column
}

interface Answer<TData> {
  lines: Filter<TData>[][]
  /** Columns whose filter goes. */
  removed: Set<string>
}

/** Reads the model's lines. `null` when any part of them does not fit the table. */
function parseLines<TData>(
  answer: string,
  columns: FilterPromptColumn[],
  current: Filter<TData>[],
  today: Date,
): Answer<TData> | null {
  // A line the model copied is the filter that was there, id and all.
  const known = new Map(
    current.map(filter => [
      writeCondition(
        filter,
        columns.find(c => c.id === filter.id),
      ).toLowerCase(),
      filter,
    ]),
  )
  const names = columns
    .flatMap(column => [
      { name: column.id.toLowerCase(), column },
      { name: column.label.toLowerCase(), column },
    ])
    .sort((a, b) => b.name.length - a.name.length)

  const parse = (text: string): ParsedCondition | null => {
    const lower = text.toLowerCase()
    for (const { name, column } of names) {
      if (!lower.startsWith(name)) continue
      const rest = text.slice(name.length).trimStart()
      const word = OPERATOR_PATTERN.exec(rest)?.[0]
      const operator =
        word && OPERATOR_WORDS.find(([w]) => w.test(word.toLowerCase()))?.[1]
      if (!operator) continue
      return { column, operator, value: rest.slice(word.length).trim() }
    }
    return null
  }

  const lines: Filter<TData>[][] = []
  const removed = new Set<string>()
  let previous: ParsedCondition | undefined
  for (const raw of answer.split("\n")) {
    const line = raw.replace(/^\s*(?:[-*]\s+|and\s+)?/i, "").trim()
    if (!line) continue
    const removal = readRemoval(line, columns)
    if (removal) {
      removed.add(removal.id)
      continue
    }
    const isAlternative = /^or\s/i.test(line)
    const alternatives: Filter<TData>[] = []
    for (const part of splitOutsideQuotes(
      line.replace(/^or\s+/i, ""),
      /\sor\s/i,
    )) {
      const same = known.get(part.trim().toLowerCase())
      if (same) {
        alternatives.push(same)
        // "brand in Nike or Adidas": Adidas belongs to the filter before it.
        previous = parse(part.trim()) ?? undefined
        continue
      }
      const conditions = readConditions(part, parse, previous)
      previous = conditions?.at(-1)
      if (!conditions) return null
      for (const { column, operator, value } of conditions) {
        const condition = toCondition(column, operator, value, today)
        if (!condition) return null
        alternatives.push({
          ...condition,
          id: column.id as Extract<keyof TData, string>,
          filterId: "",
        })
      }
    }
    previous = undefined
    if (isAlternative && lines.length > 0) lines.at(-1)!.push(...alternatives)
    else lines.push(alternatives)
  }
  return { lines, removed }
}

/** "Over 200" is on and "under 800" comes: two ends of one range, so both stay. */
function isRangeWith<TData>(on: Filter<TData>[], next: Filter<TData>[]) {
  const [a, b] = [on[0]!, next[0]!]
  if (on.length !== 1 || next.length !== 1 || Array.isArray(a.value))
    return false
  const isLow = (f: Filter<TData>) => f.operator === GT || f.operator === GTE
  const isHigh = (f: Filter<TData>) => f.operator === LT || f.operator === LTE
  return (
    (isLow(a) && isHigh(b) && Number(a.value) < Number(b.value)) ||
    (isHigh(a) && isLow(b) && Number(b.value) < Number(a.value))
  )
}

/** The lines that are on, with the answer's columns changed. */
function mergeLines<TData>(
  on: Filter<TData>[][],
  { lines, removed }: Answer<TData>,
): Filter<TData>[][] {
  const isMixed = (line: Filter<TData>[]) =>
    line.some(f => f.id !== line[0]!.id)
  const mixed = new Set(
    lines
      .filter(isMixed)
      .flat()
      .map(f => f.id),
  )
  const changed = new Set([...lines.flat().map(f => f.id), ...removed])
  const placed = new Set<Filter<TData>[]>()
  const merged = on.flatMap(line => {
    // "A or B" on two columns is one rule: a new one takes its place.
    if (line.some(f => mixed.has(f.id))) return []
    const rest = line.filter(f => !changed.has(f.id))
    if (rest.length === line.length) return [line]
    // The new lines go where the column was.
    const matching = lines.filter(l =>
      l.some(f => line.some(old => old.id === f.id)),
    )
    const next = matching.filter(l => !placed.has(l))
    if (rest.length === 0 && next.length === 1 && isRangeWith(line, next[0]!))
      return [line]
    if (rest.length > 0) {
      // Half of an "A or B" changed: "A or new B". An OR written out repeats
      // the half, so every line that had it gets the new one.
      const [only, more] = matching
      if (!only || more) return [rest]
      placed.add(only)
      return [[...rest, ...only]]
    }
    next.forEach(l => placed.add(l))
    return next
  })
  return [...merged, ...lines.filter(l => !placed.has(l))]
}

/** Rows for the table, each with an id of its own that no `other` row has. */
function toRows<TData>(
  groups: Filter<TData>[][],
  other: Filter<TData>[],
): Filter<TData>[] {
  const seen = new Set(other.map(filter => filter.filterId))
  return groups
    .flatMap((group, groupIndex) =>
      group.map((filter, index) => ({
        ...filter,
        joinOperator:
          index === 0 && groupIndex > 0
            ? JOIN_OPERATORS.OR
            : JOIN_OPERATORS.AND,
      })),
    )
    .map((filter, index) => {
      let { filterId } = filter
      if (!filterId || seen.has(filterId))
        filterId = createFilterId(filter, index)
      while (seen.has(filterId)) filterId += "~"
      seen.add(filterId)
      return { ...filter, filterId }
    })
}

/** No list of filters is this long: a model that writes more is rambling. */
const MAX_ANSWER = 10_000

/**
 * Turn a model's answer into the table's new filters. Anything that is not a
 * known column, an operator it allows and a value that fits rejects the whole
 * answer and leaves the filters as they are.
 */
export function applyFilterPromptAnswer<TData extends RowData>({
  answer,
  columns,
  filters: current,
  today,
}: {
  answer: string
  columns: FilterPromptColumn[]
  filters: Filter<TData>[]
  today: Date
}): FilterPromptResult<TData> {
  // Some models think out loud first, or wrap the answer in a code fence.
  // Only up to the last end of a thought: the search for one is slow after it.
  const end = answer.lastIndexOf("</think>")
  const thoughts = end < 0 ? 0 : end + "</think>".length
  const text = (
    answer.slice(0, thoughts).replace(/<think>[^]*?<\/think>/g, "") +
    answer.slice(thoughts)
  )
    .replace(/```\w*/g, "")
    .trim()
  const active = current.filter(isValidFilter)
  const rejected = { status: "not-understood", filters: current } as const
  if (!text || text.length > MAX_ANSWER || /^none\b/i.test(text))
    return rejected
  if (/^(clear|\(empty\))\s*$/i.test(text))
    return active.length > 0
      ? { status: "applied", filters: [] }
      : { status: "unchanged", filters: current }

  // "clear" and then lines: only those.
  const isFresh = /^clear\s*\n/i.test(text)
  const parsed = parseLines(
    text.replace(/^clear\s*\n/i, ""),
    columns,
    active,
    today,
  )
  const on = isFresh || !active.length ? [] : distribute(toGroups(active))
  if (!parsed || !on) return rejected
  // "any" on columns without a filter: often meant as "is empty".
  const isFiltered = (id: string) => active.some(f => f.id === id)
  if (!isFresh && !parsed.lines.length && ![...parsed.removed].some(isFiltered))
    return rejected
  // "clear" and then all the old lines again: the model meant "clear".
  const written = parsed.lines.flat()
  const isCopy =
    written.every(f => active.includes(f)) &&
    active.every(f => written.includes(f))
  const lines = isFresh && isCopy ? [] : mergeLines(on, parsed)
  if (lines.length === 0)
    return active.length > 0
      ? { status: "applied", filters: current.filter(f => !isValidFilter(f)) }
      : { status: "unchanged", filters: current }
  const groups = distribute(lines)
  if (!groups) return rejected
  // The same conditions in other groups match other rows.
  const groupsKey = (from: Filter<TData>[][]) =>
    JSON.stringify(from.map(group => group.map(conditionKey)))
  if (groupsKey(groups) === groupsKey(toGroups(active)))
    return { status: "unchanged", filters: current }
  // Rows the user has not finished yet stay in the menu.
  const unfinished = current.filter(filter => !isValidFilter(filter))
  return {
    status: "applied",
    filters: [...toRows(groups, unfinished), ...unfinished],
  }
}

/* ---------------------------------- Display --------------------------------- */

/** What one change did: the filters that are new and the ones that are gone. */
export function diffFilters<TData>(
  before: Filter<TData>[],
  after: Filter<TData>[],
): { added: Filter<TData>[]; removed: Filter<TData>[] } {
  // An OR written out repeats filters: name each once.
  const missingFrom = (from: Filter<TData>[], kept: Filter<TData>[]) => {
    const keys = new Set(kept.map(conditionKey))
    return from.filter(filter => {
      const key = conditionKey(filter)
      if (keys.has(key)) return false
      keys.add(key)
      return true
    })
  }
  const [old, next] = [
    before.filter(isValidFilter),
    after.filter(isValidFilter),
  ]
  return { added: missingFrom(next, old), removed: missingFrom(old, next) }
}

/** One filter in words, e.g. "Price is less than 100". */
export function formatFilter<TData>(
  filter: Filter<TData>,
  columns: FilterPromptColumn[],
): string {
  const column = columns.find(c => c.id === filter.id)
  const operator = getFilterOperators(filter.variant).find(
    o => o.value === filter.operator,
  )
  const show = (value: string) => {
    if (isDateVariant(filter.variant))
      return formatDate(new Date(Number(value))) || value
    if (filter.variant === FILTER_VARIANTS.BOOLEAN)
      return value === "true" ? "yes" : "no"
    return labelOf(value, column)
  }
  const values = Array.isArray(filter.value) ? filter.value : [filter.value]
  return [
    column?.label ?? filter.id,
    (operator?.label ?? filter.operator).toLowerCase(),
    isValueless(filter.operator)
      ? ""
      : values.map(show).join(filter.operator === BETWEEN ? " and " : ", "),
  ]
    .join(" ")
    .trim()
}
