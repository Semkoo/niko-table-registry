/**
 * Filters from plain language: picks a model, downloads it when the user
 * agrees, asks it, and writes the checked answer to the table. The UI is in
 * `filters/TableFilterPrompt*.vue`.
 */
import {
  computed,
  inject,
  nextTick,
  onMounted,
  onUnmounted,
  shallowRef,
  watch,
  type InjectionKey,
  type Ref,
} from "vue"
import type { ColumnFilter, RowData } from "@tanstack/vue-table"
import type { DataTableInstance, ExtendedColumnFilter } from "../types"
import { buildFacetedOptions } from "./build-faceted-options"
import { FILTER_OPERATORS, FILTER_VARIANTS } from "./constants"
import {
  getSearchText,
  getValidFilters,
  processFiltersForLogic,
} from "./data-table"
import {
  applyFilterPromptAnswer,
  createFilterPromptRequest,
  diffFilters,
  formatFilter,
  type FilterPromptColumn,
} from "./filter-prompt"
import type { FilterPromptModel } from "./filter-prompt-models"
import {
  columnFiltersWithoutRow,
  filtersFromTable,
  setTableFilters,
} from "./use-filter-rules"

export interface TableFilterPromptProps<TData extends RowData> {
  /**
   * Models in order of preference. The first that is ready is used; when none
   * is, the first that can be downloaded is offered. Make them once, in the
   * script: a new list starts over.
   */
  models: readonly FilterPromptModel[]
  /**
   * `v-model:filters`, for filters you hold yourself: the prompt changes these
   * in place of the table's, and you give them to the table.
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

export interface FilterPromptState {
  setup: Readonly<Ref<FilterPromptSetup>>
  /** The model in use, or the one on offer. */
  model: Readonly<Ref<FilterPromptModel | undefined>>
  /** 0 to 1 while `setup` is `loading`. */
  progress: Readonly<Ref<number>>
  /** Why the last download or start failed. */
  setupError: Readonly<Ref<string | undefined>>
  download: () => void
  cancelDownload: () => void
  /** Starts a model that is ready ahead of the first question (on focus). */
  warmUp: () => void
  /** Resolves to true when the filters changed. */
  ask: (prompt: string) => Promise<boolean>
  isAsking: Readonly<Ref<boolean>>
  stop: () => void
  outcome: Readonly<Ref<FilterPromptOutcome | undefined>>
  /** The filters are still as the last change left them. */
  canUndo: Readonly<Ref<boolean>>
  /** Puts back the filters from before the last change. */
  undo: () => void
  /** The text box, once `TableFilterPromptInput` is there. */
  input: Ref<HTMLElement | undefined>
}

export const filterPromptKey: InjectionKey<FilterPromptState> = Symbol(
  "niko-table-filter-prompt",
)

/** The prompt's state, for your own pieces inside `TableFilterPrompt`. */
export function useFilterPromptContext(): FilterPromptState {
  const context = inject(filterPromptKey, undefined)
  if (!context)
    throw new Error("Filter prompt pieces must be inside <TableFilterPrompt>.")
  return context
}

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

/** The two states that hold a table's filters. */
interface FilterState {
  columnFilters: ColumnFilter[]
  globalFilter?: unknown
}

const readState = <TData extends RowData>(
  table: DataTableInstance<TData>,
): FilterState => ({
  columnFilters: table.atoms.columnFilters.get(),
  globalFilter: table.atoms.globalFilter.get(),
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

/** How long a parent that holds the filter state may take to pass it back. */
const WRITE_TIMEOUT = 2000

/**
 * Writes the filters and waits until the table has them. One with
 * `:column-filters` and nobody who listens keeps its own, and it does not say
 * so. Then, or on Stop, it takes back what it wrote and returns false. What it
 * did not write, or the user has changed since, stays.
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
  // A set shows at once. By the next tick a parent's value is back in its place.
  await nextTick()
  for (;;) {
    const now = stateKeys(readState(table()))
    const isTaken = changed.every(slice => now[slice] === wanted[slice])
    if (isTaken && !signal.aborted) return true
    if (signal.aborted || Date.now() >= end) {
      const isOurs = (slice: (typeof changed)[number]) =>
        changed.includes(slice) &&
        (now[slice] === wanted[slice] || now[slice] === old[slice])
      // The new value again before the old one: a parent may be about to take
      // the new one, and a table that shows the old one already says nothing.
      if (isOurs("columnFilters"))
        for (const { columnFilters } of [written, before])
          table().setColumnFilters(columnFilters)
      if (isOurs("globalFilter"))
        for (const { globalFilter } of [written, before])
          table().setGlobalFilter(globalFilter)
      return false
    }
    await new Promise(resolve => setTimeout(resolve, 20))
  }
}

export function useFilterPrompt<TData extends RowData>(
  table: () => DataTableInstance<TData>,
  models: () => readonly FilterPromptModel[],
  bound: () => ExtendedColumnFilter<TData>[] | undefined,
  emit: (filters: ExtendedColumnFilter<TData>[]) => void,
): FilterPromptState {
  const setup = shallowRef<FilterPromptSetup>("checking")
  const model = shallowRef<FilterPromptModel>()
  const progress = shallowRef(0)
  const setupError = shallowRef<string>()
  const isAsking = shallowRef(false)
  const outcome = shallowRef<FilterPromptOutcome>()
  const undoStep = shallowRef<{
    run: () => void
    /** The filters this step undoes; any other change ends it. */
    after: string
  }>()

  // A copy: the parent may change its array in place, and Undo needs the old one.
  const readFilters = () => [...(bound() ?? filtersFromTable(table()))]
  /** What the filters match now, with all that a change of ours could undo. */
  const filterKey = () =>
    filtersKey(readFilters()) + (bound() ? "" : readOtherFilters(table()))

  /* ------------------------------ Picking a model ------------------------------ */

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

  async function pick() {
    const usable = models().filter(m => !failed.has(m))
    const states = await Promise.all(
      usable.map(m => m.availability().catch(() => "unavailable" as const)),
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
    question?.abort()
    stopModel()
    failed.clear()
    setupError.value = undefined
    setup.value = "checking"
    const picked = await pick()
    if (!isCurrent()) return
    model.value = picked?.model
    setup.value = !picked
      ? "unavailable"
      : picked.state === "ready"
        ? "ready"
        : "downloadable"
  }
  onMounted(chooseModel)
  watch(models, chooseModel)
  onUnmounted(() => {
    selection++
    question?.abort()
    stopModel()
  })

  /** Downloads or loads the model, once. */
  function start(target: FilterPromptModel) {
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
          if (!controller.signal.aborted) progress.value = fraction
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
    const target = model.value
    if (!target) return
    const isCurrent = startSelection()
    setup.value = "loading"
    setupError.value = undefined
    progress.value = 0
    try {
      await start(target)
      if (isCurrent()) setup.value = "ready"
    } catch (error) {
      if (!isCurrent()) return
      failed.add(target)
      setupError.value = `${target.name} did not start: ${messageOf(error)}`
      const next = await pick()
      if (!isCurrent()) return
      // Nothing else to try: offer the same one again.
      if (!next) failed.delete(target)
      model.value = next?.model ?? target
      setup.value = next?.state === "ready" ? "ready" : "downloadable"
    }
  }

  function cancelDownload() {
    selection++
    stopModel()
    progress.value = 0
    setup.value = "downloadable"
  }

  function warmUp() {
    // A failure here shows when a question is asked.
    if (model.value && setup.value === "ready")
      start(model.value).catch(() => {})
  }

  /* ----------------------------------- Asking ---------------------------------- */

  async function ask(prompt: string) {
    const target = model.value
    if (!target || setup.value !== "ready" || question || !prompt.trim())
      return false
    const controller = new AbortController()
    question = controller
    isAsking.value = true
    outcome.value = undefined
    // Ends the wait at once, whatever the model does with its signal.
    const stopped = new Promise<never>((_, reject) =>
      controller.signal.addEventListener("abort", () =>
        reject(controller.signal.reason),
      ),
    )
    const finish = (
      next: Pick<FilterPromptOutcome, "status"> & Partial<FilterPromptOutcome>,
    ) => (outcome.value = { added: [], removed: [], ...next })
    try {
      const columns = describeColumns(table())
      const before = readFilters()
      const readAll = () =>
        JSON.stringify([
          readFilters(),
          bound() ? "" : readOtherFilters(table()),
        ])
      const allBefore = readAll()
      const today = new Date()
      const { messages } = createFilterPromptRequest({
        prompt,
        columns,
        filters: before,
        today,
      })
      await Promise.race([start(target), stopped])
      const answer = await Promise.race([
        target.generate(messages, { signal: controller.signal }),
        stopped,
      ])
      controller.signal.throwIfAborted()
      // The answer is the whole list, so it must not undo a change the user
      // made by hand in the meantime.
      if (readAll() !== allBefore)
        throw new Error("The filters changed in the meantime. Try again.")
      const result = applyFilterPromptAnswer({
        answer,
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
      const after = bound()
        ? filtersKey(result.filters)
        : filtersKey(ready) +
          otherFiltersKey(
            getSearchText(globalFilter),
            columnFiltersWithoutRow(table(), new Set(ready.map(f => f.id))),
          )
      if (!bound()) {
        const isWritten = await writeFilters(
          table,
          result.filters,
          controller.signal,
        )
        if (!isWritten) {
          controller.signal.throwIfAborted()
          throw new Error("This table does not let its filters change.")
        }
      }
      emit(result.filters)
      const { added, removed } = diffFilters(before, result.filters)
      finish({
        status: "applied",
        added: added.map(filter => formatFilter(filter, columns)),
        removed: removed.map(filter => formatFilter(filter, columns)),
      })
      undoStep.value = {
        after,
        run: () => {
          if (!bound()) {
            table().setColumnFilters(columnFilters)
            table().setGlobalFilter(globalFilter)
          }
          emit(before)
        },
      }
      return true
    } catch (error) {
      if (!controller.signal.aborted)
        finish({ status: "failed", error: messageOf(error) })
      return false
    } finally {
      question = undefined
      isAsking.value = false
    }
  }

  const canUndo = computed(
    () => !isAsking.value && undoStep.value?.after === filterKey(),
  )
  function undo() {
    if (!canUndo.value) return
    undoStep.value?.run()
    outcome.value = undefined
    undoStep.value = undefined
  }

  return {
    setup,
    model,
    progress,
    setupError,
    download,
    cancelDownload,
    warmUp,
    ask,
    isAsking,
    stop: () => question?.abort(),
    outcome,
    canUndo,
    undo,
    input: shallowRef(),
  }
}
