/**
 * Filters from plain language: picks a model, downloads it when the user
 * agrees, asks it, and writes the checked answer to the table. The UI is in
 * `filters/table-filter-prompt*.svelte`.
 */
import { getContext, setContext, tick, untrack } from "svelte"
import type { ColumnFilter, RowData } from "@tanstack/svelte-table"
import type { DataTableInstance, ExtendedColumnFilter } from "../types.js"
import { buildFacetedOptions } from "../lib/build-faceted-options.js"
import { FILTER_OPERATORS, FILTER_VARIANTS } from "../lib/constants.js"
import {
  getSearchText,
  getValidFilters,
  processFiltersForLogic,
} from "../lib/data-table.js"
import type { FilterPromptModel } from "../lib/filter-prompt-models.js"
import {
  applyFilterPromptAnswer,
  createFilterPromptRequest,
  diffFilters,
  formatFilter,
  type FilterPromptColumn,
} from "../lib/filter-prompt.js"
import {
  columnFiltersWithoutRow,
  filtersFromTable,
  setTableFilters,
} from "./use-filter-rules.svelte.js"

export interface TableFilterPromptProps<TData extends RowData> {
  /**
   * Models in order of preference. The first that is ready is used; when none
   * is, the first that can be downloaded is offered. Make them once, in the
   * script: a new list starts over.
   */
  models: readonly FilterPromptModel[]
  /**
   * `bind:filters`, for filters you hold yourself, `[]` at first: the prompt
   * changes these in place of the table's, and you give them to the table.
   */
  filters?: ExtendedColumnFilter<TData>[]
}

export type FilterPromptSetup =
  /** Asking the models whether they can run here. */
  | "checking"
  /** No model works in this browser. */
  | "unavailable"
  /** A model works after a download: `download()` starts it. */
  | "downloadable"
  /** The download or start the user asked for is running: see `progress`. */
  | "loading"
  | "ready"

export interface FilterPromptOutcome {
  status: "applied" | "unchanged" | "not-understood" | "failed"
  /** The filters the change turned on and off, in words. */
  added: string[]
  removed: string[]
  /** Why it failed. */
  error?: string
}

/** Read each one where you use it, so that Svelte tracks it. */
export interface FilterPromptState {
  readonly setup: FilterPromptSetup
  /** The model in use, or the one on offer. */
  readonly model: FilterPromptModel | undefined
  /** 0 to 1 while `setup` is `loading`. */
  readonly progress: number
  /** Why the last download or start failed. */
  readonly setupError: string | undefined
  download: () => void
  cancelDownload: () => void
  /** Starts a model that is ready ahead of the first question (on focus). */
  warmUp: () => void
  /**
   * Resolves to true when the filters changed. A question that is still
   * waiting for its answer is dropped.
   */
  ask: (prompt: string) => Promise<boolean>
  readonly isAsking: boolean
  stop: () => void
  readonly outcome: FilterPromptOutcome | undefined
  /** The filters are still as the last change left them. */
  readonly canUndo: boolean
  /** Puts back the filters from before the last change. */
  undo: () => void
  /** The text box, once `TableFilterPromptInput` is there. */
  input: HTMLElement | undefined
}

const filterPromptKey = Symbol("niko-table-filter-prompt")

/** The prompt's state, for your own pieces inside `TableFilterPrompt`. */
export function useFilterPromptContext(): FilterPromptState {
  const context = getContext<FilterPromptState | undefined>(filterPromptKey)
  if (!context)
    throw new Error("Filter prompt pieces must be inside <TableFilterPrompt>.")
  return context
}

/** Shares `useFilterPrompt`'s state with the pieces inside. */
export const provideFilterPrompt = (state: FilterPromptState) =>
  setContext(filterPromptKey, state)

/** The table's filterable columns, for the model. Walks the rows once per call. */
function describeColumns<TData extends RowData>(
  table: DataTableInstance<TData>,
): FilterPromptColumn[] {
  return table
    .getAllLeafColumns()
    .filter(column => column.getCanFilter())
    .map(column => {
      const meta = column.columnDef.meta
      const variant = meta?.variant ?? FILTER_VARIANTS.TEXT
      const isSelect =
        variant === FILTER_VARIANTS.SELECT ||
        variant === FILTER_VARIANTS.MULTI_SELECT
      const readsRows = !meta?.options?.length && meta?.autoOptions !== false
      return {
        id: column.id,
        label: meta?.label ?? column.id,
        variant,
        unit: meta?.unit,
        // All values, not only those the filters leave: "also Adidas" must work
        // while the table shows Nike.
        options: isSelect
          ? readsRows
            ? buildFacetedOptions(
                table,
                table.getCoreRowModel().rows,
                column.id,
                [],
                undefined,
                {
                  limitToFilteredRows: false,
                  dynamicCounts: false,
                  showCounts: false,
                  autoOptionsFormat: meta?.autoOptionsFormat ?? true,
                  formatOptionLabel: meta?.formatOptionLabel,
                },
              )
            : meta?.options
          : undefined,
      }
    })
}

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error)

/** The longest request: more would not fit a small model. */
export const MAX_PROMPT_LENGTH = 300

/** Longer than any answer that is read, thoughts aside. */
const MAX_ANSWER = 20_000
/** Choices to compare with, over all that are not spelled exactly. */
const MAX_LOOKUPS = 200_000
/** As many are looked up however long the list is: about a second at most. */
const FREE_MISSES = 5

const OPERATOR =
  /^\s*(?:(?:does not contain|not contains|contains|not in|in|is not|is|ilike|like|between|before|after|since|is empty|empty)(?:\s|$)|!=|[<>]=?|==?)/i

/**
 * Would the check take seconds? A choice that is not spelled exactly is
 * compared with every choice of its column, and an answer can hold hundreds.
 */
function isTooSlow(text: string, columns: FilterPromptColumn[]) {
  const names = columns
    .flatMap(column => [
      { name: column.id.toLowerCase(), column },
      { name: column.label.toLowerCase(), column },
    ])
    .sort((a, b) => b.name.length - a.name.length)
  const spelled = new Map<FilterPromptColumn, Set<string>>()
  let current: FilterPromptColumn | undefined
  let misses = 0
  let lookups = 0
  for (const raw of text.replace(/```\w*/g, "").split(/[|,\n]|\sor\s/i)) {
    let part = raw.replace(/^\s*(?:(?:[-*]|and|or)\s+)*/i, "")
    const lower = part.toLowerCase()
    // A part with no column of its own is one more choice of the last one.
    const own = names.find(
      ({ name }) =>
        lower.startsWith(name) && OPERATOR.test(part.slice(name.length)),
    )
    if (own) {
      current = own.column
      part = part.slice(own.name.length).replace(OPERATOR, "")
    }
    part = part.trim().replace(/^(["'])(.*)\1$/, "$2")
    const options = current?.options
    if (!current || !options?.length || !part) continue
    let exact = spelled.get(current)
    if (!exact) {
      exact = new Set(options.flatMap(o => [o.label, o.value]))
      spelled.set(current, exact)
    }
    if (exact.has(part)) continue
    misses++
    lookups += options.length
    if (misses > FREE_MISSES && lookups > MAX_LOOKUPS) return true
  }
  return false
}

/**
 * A model's answer, ready to be checked. Nobody checked it yet, so it may be
 * anything: very long text or a long run of spaces would take the check
 * minutes.
 */
function readAnswer(
  answer: unknown,
  name: string,
  columns: FilterPromptColumn[],
) {
  if (typeof answer !== "string") throw new Error(`${name} sent no answer.`)
  const text = answer
    .split("</think>")
    .at(-1)!
    .replace(/[^\S\n]{20,}/g, " ")
    .slice(0, MAX_ANSWER)
  // Nothing: not understood.
  return isTooSlow(text, columns) ? "" : text
}

/** A free text longer than any request is the model rambling, not a filter. */
const isRambling = <TData extends RowData>(
  { id, value }: ExtendedColumnFilter<TData>,
  columns: FilterPromptColumn[],
) =>
  !columns.find(c => c.id === id)?.options?.length &&
  [value].flat().some(text => String(text).length > MAX_PROMPT_LENGTH)

/** Why the model gave no answer, and what to do when trying again can help. */
function explain(error: unknown, name: string) {
  const text = messageOf(error)
  // `chatApiModel` on a reply that is not an answer: an error page, or `null`.
  const isUnreadable =
    error instanceof SyntaxError ||
    (error instanceof TypeError && text.includes("choices"))
  const why = isUnreadable
    ? `${name} sent no answer.`
    : text.replace(/[.!?]?\s*$/, ".")
  const status = Number(/ answered (\d{3})\.$/.exec(why)?.[1])
  // Each browser has its own words for a failed request.
  const isNetwork =
    error instanceof TypeError &&
    /fetch|network|load failed|connection/i.test(text)
  return isNetwork || status === 429 || status >= 500
    ? `${why} Try again in a moment.`
    : why
}

/** The two states that hold a table's filters. */
interface FilterState {
  columnFilters: ColumnFilter[]
  globalFilter?: unknown
}

const readState = <TData extends RowData>(
  table: DataTableInstance<TData>,
): FilterState => ({
  columnFilters: table.atoms.columnFilters?.get() ?? [],
  globalFilter: table.atoms.globalFilter?.get(),
})

const otherFiltersKey = (search: unknown, columnFilters: ColumnFilter[]) =>
  JSON.stringify([search, columnFilters])

/**
 * The table's filter state that `filtersFromTable` leaves out: the text search
 * and the filters of custom widgets. With OR rows in the global filter it
 * reads no column filter at all, so a slider's range counts here then.
 */
function readOtherFilters<TData extends RowData>(
  table: DataTableInstance<TData>,
) {
  const { columnFilters, globalFilter } = readState(table)
  const hasOrRows = typeof globalFilter === "object" && globalFilter !== null
  return otherFiltersKey(
    getSearchText(globalFilter),
    hasOrRows ? columnFilters : columnFiltersWithoutRow(table, new Set()),
  )
}

const PLAIN_OPERATORS: Partial<Record<string, string>> = {
  [FILTER_OPERATORS.IN]: FILTER_OPERATORS.EQ,
  [FILTER_OPERATORS.NOT_IN]: FILTER_OPERATORS.NEQ,
}

/** What the filters match, whatever their ids or the shape the table stores them in. */
function filtersKey<TData>(filters: ExtendedColumnFilter<TData>[]): string {
  // The table merges "Nike or Adidas" rows into one.
  const { processedFilters } = processFiltersForLogic(filters)
  return JSON.stringify(
    processedFilters.map(({ id, operator, value, joinOperator }, index) => {
      // The filter menu writes a list with one choice as a plain "is".
      const isOne = Array.isArray(value) && value.length === 1
      return [
        id,
        isOne ? (PLAIN_OPERATORS[operator] ?? operator) : operator,
        isOne ? value[0] : value,
        index === 0 ? "and" : (joinOperator ?? "and"),
      ]
    }),
  )
}

/** Each state as text, whatever the ids or the shape its rows have. */
function stateKeys({ columnFilters, globalFilter }: FilterState) {
  const rowsKey = (rows: unknown) =>
    filtersKey(rows as ExtendedColumnFilter<RowData>[])
  const isObject = (value: unknown): value is object =>
    typeof value === "object" && value !== null && !Array.isArray(value)
  return {
    columnFilters: JSON.stringify(
      columnFilters
        .map(({ id, value }) => [
          id,
          isObject(value) ? rowsKey([value]) : value,
        ])
        .sort(([a], [b]) => String(a).localeCompare(String(b))),
    ),
    globalFilter:
      isObject(globalFilter) && "filters" in globalFilter
        ? rowsKey(globalFilter.filters) + getSearchText(globalFilter)
        : JSON.stringify(globalFilter ?? ""),
  }
}

/** How long a page that holds the filter state may take to pass it back. */
const WRITE_TIMEOUT = 2000
/** How long a value that is not ours must stay to be the page's answer. */
const SETTLED = 100

const pause = () => new Promise(resolve => setTimeout(resolve, 20))

/** One place that holds filters, which its page may change or pass back late. */
interface Cell {
  read: () => unknown
  set: (value: unknown) => void
  /** What the value matches. */
  key: (value: unknown) => string
  /** Each filter in it, with its column. */
  parts: (value: unknown) => { id: string; key: string }[]
}

/** The columns whose filters differ. */
function changedColumns(cell: Cell, from: unknown, to: unknown) {
  const [old, next] = [cell.parts(from), cell.parts(to)]
  const without = (list: typeof old, other: typeof old) => {
    const keys = new Set(other.map(({ key }) => key))
    return list.filter(({ key }) => !keys.has(key)).map(({ id }) => id)
  }
  return new Set([...without(old, next), ...without(next, old)])
}

/** Is `now` what a page made of `wanted`, all of it or a part? */
function isFrom(cell: Cell, now: unknown, old: unknown, wanted: unknown) {
  if (cell.key(now) === cell.key(old)) return false
  const [is, was, asked] = [now, old, wanted].map(
    value => new Set(cell.parts(value).map(({ key }) => key)),
  ) as [Set<string>, Set<string>, Set<string>]
  return (
    [...is].every(part => was.has(part) || asked.has(part)) &&
    [...was].every(part => is.has(part) || !asked.has(part))
  )
}

/**
 * Sets a value and waits until the page has it. A page that is late can pass
 * back a change the user made before this one, and then lose it to this one: so
 * that one is set again.
 */
async function putBack(cell: Cell, value: unknown) {
  const end = Date.now() + WRITE_TIMEOUT
  let shown = cell.key(cell.read())
  for (;;) {
    let theirs: { value: unknown } | undefined
    cell.set(value)
    await tick()
    while (cell.key(cell.read()) !== cell.key(value)) {
      if (Date.now() >= end) return
      const now = cell.read()
      if (cell.key(now) !== shown) theirs = { value: now }
      await pause()
    }
    if (!theirs) return
    shown = cell.key(value)
    value = theirs.value
  }
}

/**
 * Writes the filters and waits until the page has them. A page that keeps
 * `bind:columnFilters={() => mine, () => {}}` as they are does not say so. Then,
 * or on Stop, it takes back what it wrote and answers `refused`. What it did
 * not write, or the user has changed since, stays. `changed`: the page made
 * something else of it. A change in other columns only is the user's, and says
 * nothing about ours.
 */
async function writeFilters(
  cells: Cell[],
  write: () => unknown[],
  signal: AbortSignal,
): Promise<"written" | "changed" | "refused"> {
  const before = cells.map(cell => cell.read())
  const wanted = write()
  const waiting = cells
    .map((cell, i) => ({ cell, old: before[i], wanted: wanted[i] }))
    .filter(({ cell, old, wanted }) => cell.key(old) !== cell.key(wanted))
  const isAnswered = ({ cell, old, wanted }: (typeof waiting)[number]) => {
    const asked = changedColumns(cell, old, wanted)
    const now = changedColumns(cell, old, cell.read())
    // No column at all: only "and" or "or" changed.
    return asked.size && now.size
      ? [...now].some(id => asked.has(id))
      : cell.key(cell.read()) !== cell.key(old)
  }
  const end = Date.now() + WRITE_TIMEOUT
  let last = ""
  let since = Date.now()
  // A set shows at once. By the next tick a page's value is back in its place.
  await tick()
  for (;;) {
    const now = waiting.map(({ cell }) => cell.key(cell.read()))
    const isAll = (
      test: (each: (typeof waiting)[number], i: number) => boolean,
    ) => waiting.every(test)
    if (now.join("\n") !== last) {
      last = now.join("\n")
      since = Date.now()
    }
    const isLate = Date.now() >= end
    if (!signal.aborted && !isLate) {
      if (isAll(({ cell, wanted }, i) => now[i] === cell.key(wanted)))
        return "written"
      if (Date.now() - since >= SETTLED && waiting.every(isAnswered))
        return "changed"
    } else {
      let isKept = false
      for (const each of [...waiting]) {
        const { cell, old, wanted } = each
        const value = cell.read()
        // The page may still be about to take the new value. Setting the old one
        // now would do nothing: the table shows it already. So wait.
        if (cell.key(value) === cell.key(old)) continue
        const isWhole = cell.key(value) === cell.key(wanted)
        if (isWhole || (signal.aborted && isFrom(cell, value, old, wanted))) {
          waiting.splice(waiting.indexOf(each), 1)
          await putBack(cell, old)
        } else if (signal.aborted) {
          // The user's own. Ours may still come over it.
          each.old = value
        } else isKept ||= isAnswered(each)
      }
      if (isKept) return "changed"
      if (isLate || waiting.length === 0) return "refused"
    }
    await pause()
  }
}

/** The rows with an "or", which the global filter holds. */
const rowsOf = (value: unknown) =>
  typeof value === "object" && value !== null && "filters" in value
    ? (value.filters as ExtendedColumnFilter<RowData>[])
    : []

/** The table's two filter states, to write to. */
function tableCells<TData extends RowData>(
  table: () => DataTableInstance<TData>,
): [Cell, Cell] {
  const keyOf = (slice: keyof FilterState) => (value: unknown) =>
    stateKeys({ columnFilters: [], [slice]: value })[slice]
  const columnKey = keyOf("columnFilters")
  const globalKey = keyOf("globalFilter")
  return [
    {
      read: () => readState(table()).columnFilters,
      set: value => table().setColumnFilters(value as ColumnFilter[]),
      key: columnKey,
      parts: value =>
        (value as ColumnFilter[]).map(each => ({
          id: each.id,
          key: columnKey([each]),
        })),
    },
    {
      read: () => readState(table()).globalFilter,
      set: value => table().setGlobalFilter(value),
      key: globalKey,
      parts: value => [
        ...rowsOf(value).map(row => ({ id: row.id, key: filtersKey([row]) })),
        { id: "search", key: JSON.stringify(["search", getSearchText(value)]) },
      ],
    },
  ]
}

/**
 * What `TableFilterPrompt` runs. `bound` is its `bind:filters`, and `assign`
 * sets it.
 */
export function useFilterPrompt<TData extends RowData>(
  table: () => DataTableInstance<TData>,
  models: () => readonly FilterPromptModel[],
  bound: () => ExtendedColumnFilter<TData>[] | undefined,
  assign: (filters: ExtendedColumnFilter<TData>[]) => void,
): FilterPromptState {
  let setup = $state.raw<FilterPromptSetup>("checking")
  let model = $state.raw<FilterPromptModel>()
  let progress = $state.raw(0)
  let setupError = $state.raw<string>()
  let isAsking = $state.raw(false)
  let outcome = $state.raw<FilterPromptOutcome>()
  let undoStep = $state.raw<{
    run: () => void
    /** The filters this step undoes; any other change ends it. */
    after: string
  }>()
  let input = $state.raw<HTMLElement>()

  // Only ever set when the page holds them: a prop nobody binds would keep what
  // it is set to, and hide the table's own filters from then on.
  const isHeld = () => bound() !== undefined
  // A copy: the page may change its array in place, and Undo needs the old one.
  const readHeld = () =>
    $state.snapshot(bound() ?? []) as ExtendedColumnFilter<TData>[]
  const readFilters = () => (isHeld() ? readHeld() : filtersFromTable(table()))
  const heldCell: Cell = {
    read: readHeld,
    set: value => assign(value as ExtendedColumnFilter<TData>[]),
    key: value => filtersKey(value as ExtendedColumnFilter<TData>[]),
    parts: value =>
      (value as ExtendedColumnFilter<TData>[]).map(each => ({
        id: each.id,
        key: filtersKey([each]),
      })),
  }
  /** What the filters match now, with all that a change of ours could undo. */
  const filterKey = () =>
    filtersKey(readFilters()) + (isHeld() ? "" : readOtherFilters(table()))

  /* ------------------------------ Picking a model ------------------------------ */

  let list: readonly FilterPromptModel[] = []
  // Goes up when the models change or the user cancels: a download that ends
  // after that must not choose the model any more.
  let selection = 0
  const startSelection = () => {
    const started = ++selection
    return () => selection === started
  }
  // A model that failed to start is passed over for the next one.
  const failed = new Set<FilterPromptModel>()
  let running:
    | {
        model: FilterPromptModel
        controller: AbortController
        done: Promise<void>
        release?: () => void
      }
    | undefined
  let question: AbortController | undefined
  /** Ends when the last question no longer touches the filters. */
  let answering: Promise<unknown> = Promise.resolve()

  /** In order, so that a ready model keeps the ones after it untouched. */
  async function pick() {
    let next: FilterPromptModel | undefined
    for (const each of list.filter(m => !failed.has(m))) {
      let state
      try {
        state = await each.availability()
      } catch {
        continue
      }
      if (state === "ready") return { model: each, state }
      if (state === "downloadable") next ??= each
    }
    return next && { model: next, state: "downloadable" as const }
  }

  function stopModel() {
    running?.controller.abort()
    running?.release?.()
    running = undefined
  }

  async function chooseModel() {
    const isCurrent = startSelection()
    stop()
    stopModel()
    failed.clear()
    setupError = undefined
    setup = "checking"
    const picked = await pick()
    if (!isCurrent()) return
    model = picked?.model
    setup = !picked
      ? "unavailable"
      : picked.state === "ready"
        ? "ready"
        : "downloadable"
  }

  // Effects run in the browser only: the server never asks a model.
  let isChosen = false
  $effect(() => {
    const next = [...models()]
    // `models={[mine, other]}` in markup is a new list each time it is read.
    const isSame =
      isChosen &&
      next.length === list.length &&
      next.every((each, i) => each === list[i])
    if (isSame) return
    isChosen = true
    list = next
    untrack(() => void chooseModel())
  })
  $effect(() => () => {
    selection++
    stop()
    stopModel()
  })

  /** Downloads or loads the model, once. */
  async function start(target: FilterPromptModel) {
    if (running?.model === target) return running.done
    const controller = new AbortController()
    const { messages } = createFilterPromptRequest<TData>({
      prompt: "",
      columns: describeColumns(table()),
      filters: [],
      today: new Date(),
    })
    const begin = async () => {
      const release = await target.start?.({
        messages: messages.slice(0, -1),
        signal: controller.signal,
        onProgress: fraction => {
          if (!controller.signal.aborted) progress = fraction
        },
      })
      if (controller.signal.aborted) {
        release?.()
        throw controller.signal.reason
      }
      if (running === run) run.release = release
    }
    const run: NonNullable<typeof running> = {
      model: target,
      controller,
      done: Promise.resolve(),
    }
    running = run
    run.done = begin()
    // A failed start must not stay: the next try begins again.
    run.done.catch(() => {
      if (running === run) running = undefined
    })
    return run.done
  }

  async function download() {
    const target = model
    if (!target || setup === "loading") return
    const isCurrent = startSelection()
    setup = "loading"
    setupError = undefined
    progress = 0
    try {
      await start(target)
      if (isCurrent()) setup = "ready"
    } catch (error) {
      if (!isCurrent()) return
      failed.add(target)
      setupError = `${target.name} did not start: ${messageOf(error)}`
      const next = await pick()
      if (!isCurrent()) return
      // Nothing else to try: offer the same one again.
      if (!next) failed.delete(target)
      model = next?.model ?? target
      setup = next?.state === "ready" ? "ready" : "downloadable"
    }
  }

  function cancelDownload() {
    if (setup !== "loading") return
    selection++
    stopModel()
    progress = 0
    setup = "downloadable"
  }

  function warmUp() {
    // A failure here shows when a question is asked.
    if (model && setup === "ready") start(model).catch(() => {})
  }

  /* ----------------------------------- Asking ---------------------------------- */

  /** The last question wins: one that still waits is dropped first. */
  async function ask(prompt: string) {
    const target = model
    if (!target || setup !== "ready" || !prompt.trim()) return false
    question?.abort()
    const controller = new AbortController()
    question = controller
    isAsking = true
    outcome = undefined
    // The dropped one may be taking back what it wrote.
    const answered = answering.then(() =>
      answer(target, prompt, controller.signal),
    )
    answering = answered
    const isApplied = await answered
    if (question === controller) {
      question = undefined
      isAsking = false
    }
    return isApplied
  }

  /** At once, also when the table is still taking a change back. */
  function stop() {
    question?.abort()
    question = undefined
    isAsking = false
  }

  /** Never throws: what went wrong is in `outcome`. */
  async function answer(
    target: FilterPromptModel,
    prompt: string,
    signal: AbortSignal,
  ) {
    const finish = (
      next: Pick<FilterPromptOutcome, "status"> & Partial<FilterPromptOutcome>,
    ) => (outcome = { added: [], removed: [], ...next })
    try {
      signal.throwIfAborted()
      // Ends the wait at once, whatever the model does with its signal.
      const stopped = new Promise<never>((_, reject) =>
        signal.addEventListener("abort", () => reject(signal.reason)),
      )
      const columns = describeColumns(table())
      const before = readFilters()
      const readAll = () =>
        JSON.stringify([
          readFilters(),
          isHeld() ? "" : readOtherFilters(table()),
        ])
      const allBefore = readAll()
      const today = new Date()
      const { messages } = createFilterPromptRequest({
        prompt,
        columns,
        filters: before,
        today,
      })
      const askModel = async () => {
        await start(target)
        signal.throwIfAborted()
        return readAnswer(
          await target.generate(messages, { signal }),
          target.name,
          columns,
        )
      }
      const text = await Promise.race([askModel(), stopped]).catch(error => {
        throw new Error(explain(error, target.name))
      })
      signal.throwIfAborted()
      // The answer is the whole list, so it must not undo a change the user
      // made by hand in the meantime.
      if (readAll() !== allBefore)
        throw new Error("The filters changed in the meantime. Try again.")
      const result = applyFilterPromptAnswer({
        answer: text,
        columns,
        filters: before,
        today,
      })
      const isRefused = diffFilters(before, result.filters).added.some(filter =>
        isRambling(filter, columns),
      )
      if (result.status !== "applied" || isRefused) {
        finish({ status: isRefused ? "not-understood" : result.status })
        return false
      }
      const held = isHeld()
      const { columnFilters, globalFilter } = readState(table())
      const others = readOtherFilters(table())
      // Rows still waiting for a value never reach the table.
      const ready = getValidFilters(result.filters)
      const expected =
        filtersKey(ready) +
        otherFiltersKey(
          getSearchText(globalFilter),
          columnFiltersWithoutRow(table(), new Set(ready.map(f => f.id))),
        )
      const written = await (held
        ? writeFilters(
            [heldCell],
            () => {
              assign(result.filters)
              return [result.filters]
            },
            signal,
          )
        : writeFilters(
            tableCells(table),
            () => {
              const next = setTableFilters(table(), result.filters)
              return [next.columnFilters, next.globalFilter]
            },
            signal,
          ))
      signal.throwIfAborted()
      if (written === "refused")
        throw new Error(
          held
            ? "The page kept its filters as they were."
            : "This table does not let its filters change.",
        )
      // What the page made of it, not what the model asked for.
      const now = written === "changed" ? readFilters() : result.filters
      const asked = changedColumns(heldCell, before, result.filters)
      const isOurs = ({ id }: ExtendedColumnFilter<TData>) => asked.has(id)
      const changes = diffFilters(before, now)
      const added = changes.added.filter(isOurs)
      const removed = changes.removed.filter(isOurs)
      finish({
        status: "applied",
        added: added.map(filter => formatFilter(filter, columns)),
        removed: removed.map(filter => formatFilter(filter, columns)),
      })
      // Undo would take a change of the user's with it.
      const isMixed =
        written === "changed" &&
        ([...changes.added, ...changes.removed].some(f => !isOurs(f)) ||
          (!held && readOtherFilters(table()) !== others))
      undoStep = isMixed
        ? undefined
        : {
            after: held || written === "changed" ? filterKey() : expected,
            run: () => {
              if (held) return assign(before)
              table().setColumnFilters(columnFilters)
              table().setGlobalFilter(globalFilter)
            },
          }
      return true
    } catch (error) {
      if (!signal.aborted) finish({ status: "failed", error: messageOf(error) })
      return false
    }
  }

  const canUndo = $derived(
    !isAsking && undoStep !== undefined && undoStep.after === filterKey(),
  )
  function undo() {
    if (!canUndo) return
    undoStep?.run()
    outcome = undefined
    undoStep = undefined
  }

  return {
    get setup() {
      return setup
    },
    get model() {
      return model
    },
    get progress() {
      return progress
    },
    get setupError() {
      return setupError
    },
    download,
    cancelDownload,
    warmUp,
    ask,
    get isAsking() {
      return isAsking
    },
    stop,
    get outcome() {
      return outcome
    },
    get canUndo() {
      return canUndo
    },
    undo,
    get input() {
      return input
    },
    set input(next) {
      input = next
    },
  }
}
