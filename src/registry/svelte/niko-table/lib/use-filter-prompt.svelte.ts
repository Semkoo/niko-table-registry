/**
 * Filters from plain language: picks a model, downloads it when the user
 * agrees, asks it, and writes the checked answer to the table. The UI is in
 * `filters/TableFilterPrompt*.svelte`.
 */
import { getContext, setContext, tick, untrack } from "svelte"
import type { ColumnFilter, RowData } from "@tanstack/svelte-table"
import type { DataTableInstance, ExtendedColumnFilter } from "../types.js"
import { buildFacetedOptions } from "./build-faceted-options.js"
import { FILTER_OPERATORS, FILTER_VARIANTS } from "./constants.js"
import {
  getSearchText,
  getValidFilters,
  processFiltersForLogic,
} from "./data-table.js"
import type { FilterPromptModel } from "./filter-prompt-models.js"
import {
  applyFilterPromptAnswer,
  createFilterPromptRequest,
  diffFilters,
  formatFilter,
  type FilterPromptColumn,
} from "./filter-prompt.js"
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

/** Longer than any answer that is read, thoughts aside. */
const MAX_ANSWER = 20_000

/**
 * A model's answer, ready to be checked. Nobody checked it yet, so it may be
 * anything: very long text or a long run of spaces would take the check
 * minutes.
 */
function readAnswer(answer: unknown, name: string) {
  if (typeof answer !== "string") throw new Error(`${name} sent no answer.`)
  return answer
    .split("</think>")
    .at(-1)!
    .replace(/[^\S\n]{20,}/g, " ")
    .slice(0, MAX_ANSWER)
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

/**
 * Writes the filters and waits until the table has them. A page that keeps
 * `bind:columnFilters={() => mine, () => {}}` as they are does not say so. Then,
 * or on Stop, it takes back what it wrote and returns false. What it did not
 * write, or the user has changed since, stays.
 */
async function writeFilters<TData extends RowData>(
  table: () => DataTableInstance<TData>,
  filters: ExtendedColumnFilter<TData>[],
  signal: AbortSignal,
) {
  const before = readState(table())
  const written = setTableFilters(table(), filters)
  const old = stateKeys(before)
  const wanted = stateKeys(written)
  const changed = (["columnFilters", "globalFilter"] as const).filter(
    slice => wanted[slice] !== old[slice],
  )
  const end = Date.now() + WRITE_TIMEOUT
  const toTakeBack = new Set(changed)
  // A set shows at once. By the next tick a page's value is back in its place.
  await tick()
  for (;;) {
    const now = stateKeys(readState(table()))
    const isLate = Date.now() >= end
    if (!signal.aborted && !isLate) {
      if (changed.every(slice => now[slice] === wanted[slice])) return true
    } else {
      for (const slice of toTakeBack) {
        // The page may still be about to take the new value. Setting the old one
        // now would do nothing: the table shows it already. So wait.
        if (now[slice] === old[slice]) continue
        toTakeBack.delete(slice)
        if (now[slice] !== wanted[slice]) continue
        if (slice === "globalFilter") table().setGlobalFilter(before[slice])
        else table().setColumnFilters(before[slice])
      }
      if (isLate || toTakeBack.size === 0) return false
    }
    await new Promise(resolve => setTimeout(resolve, 20))
  }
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
  const readFilters = () =>
    isHeld()
      ? ($state.snapshot(bound()) as ExtendedColumnFilter<TData>[])
      : filtersFromTable(table())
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

  async function pick() {
    const usable = list.filter(m => !failed.has(m))
    const states = await Promise.all(
      usable.map(async m => {
        try {
          return await m.availability()
        } catch {
          return "unavailable"
        }
      }),
    )
    const ready = states.indexOf("ready")
    const next = ready >= 0 ? ready : states.indexOf("downloadable")
    return next < 0 ? undefined : { model: usable[next]!, state: states[next]! }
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
        )
      }
      const text = await Promise.race([askModel(), stopped]).catch(error => {
        const why = messageOf(error).replace(/[.!?]?\s*$/, ".")
        throw new Error(`${why} Try again in a moment.`)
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
      if (result.status !== "applied") {
        finish({ status: result.status })
        return false
      }
      const { columnFilters, globalFilter } = readState(table())
      // Rows still waiting for a value never reach the table.
      const ready = getValidFilters(result.filters)
      const after = isHeld()
        ? filtersKey(result.filters)
        : filtersKey(ready) +
          otherFiltersKey(
            getSearchText(globalFilter),
            columnFiltersWithoutRow(table(), new Set(ready.map(f => f.id))),
          )
      if (isHeld()) assign(result.filters)
      else if (!(await writeFilters(table, result.filters, signal))) {
        signal.throwIfAborted()
        throw new Error("This table does not let its filters change.")
      }
      const { added, removed } = diffFilters(before, result.filters)
      finish({
        status: "applied",
        added: added.map(filter => formatFilter(filter, columns)),
        removed: removed.map(filter => formatFilter(filter, columns)),
      })
      undoStep = {
        after,
        run: () => {
          if (isHeld()) return assign(before)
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
