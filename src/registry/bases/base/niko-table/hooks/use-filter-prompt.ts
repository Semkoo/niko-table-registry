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
 * Filters from plain language: picks a model, downloads it when the user
 * agrees, asks it, and writes the checked answer to the table. The UI is in
 * `filters/table-filter-prompt.tsx`.
 */

import * as React from "react"
import { flushSync } from "react-dom"
import type { ColumnFilter, RowData } from "@tanstack/react-table"

import { buildFacetedOptions } from "../lib/build-faceted-options"
import { FILTER_OPERATORS, FILTER_VARIANTS } from "../lib/constants"
import { getValidFilters, processFiltersForLogic } from "../lib/data-table"
import {
  applyFilterPromptAnswer,
  createFilterPromptRequest,
  diffFilters,
  formatFilter,
  type FilterPromptColumn,
} from "../lib/filter-prompt"
import type { FilterPromptModel } from "../lib/filter-prompt-models"
import type { DataTableInstance, ExtendedColumnFilter } from "../types"
import {
  columnFiltersWithoutRow,
  filtersFromTable,
  setTableFilters,
} from "./use-sync-filters-with-table"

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

export interface UseFilterPromptOptions<TData extends RowData> {
  table: DataTableInstance<TData>
  /**
   * Models in order of preference. The first that is ready is used; when none
   * is, the first that can be downloaded is offered. Create them outside the
   * component, so every render and every table shares them.
   */
  models: readonly FilterPromptModel[]
  /** The filter rows, when you hold them yourself. */
  filters?: ExtendedColumnFilter<TData>[]
  onFiltersChange?: (filters: ExtendedColumnFilter<TData>[]) => void
}

export interface FilterPromptState {
  setup: FilterPromptSetup
  /** The model in use, or the one on offer. */
  model: FilterPromptModel | undefined
  /** 0 to 1 while `setup` is `loading`. */
  progress: number
  /** Why the last download or start failed. */
  setupError: string | undefined
  download: () => void
  cancelDownload: () => void
  /** Starts a model that is ready ahead of the first question (on focus). */
  warmUp: () => void
  /** Resolves to true when the filters changed. */
  ask: (prompt: string) => Promise<boolean>
  isAsking: boolean
  stop: () => void
  outcome: FilterPromptOutcome | undefined
  /** Puts back the filters from before the last change, while they still apply. */
  undo: (() => void) | undefined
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

/** The text search in the global filter; filter rows with an OR sit there too. */
const searchOf = (globalFilter: unknown) =>
  typeof globalFilter === "object" ? "" : (globalFilter ?? "")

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
  const { columnFilters, globalFilter } = table.state
  const hasOrRows = typeof globalFilter === "object" && globalFilter !== null
  return otherFiltersKey(
    searchOf(globalFilter),
    hasOrRows ? columnFilters : columnFiltersWithoutRow(table, new Set()),
  )
}

/** How long a parent that holds the filter state may take to pass it back. */
const WRITE_TIMEOUT = 2000

/** The two states that hold a table's filters. */
interface FilterState {
  columnFilters: ColumnFilter[]
  globalFilter?: unknown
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
        ? rowsKey(globalFilter.filters)
        : JSON.stringify(globalFilter ?? ""),
  }
}

/**
 * Writes the filters and waits until the table has them. One with
 * `state.columnFilters` and no `onColumnFiltersChange` keeps its own, and it
 * does not say so. Then, or on Stop, it takes back what it wrote and returns
 * false. What it did not write, or the user has changed since, stays.
 */
async function writeFilters<TData extends RowData>(
  read: () => DataTableInstance<TData>,
  filters: ExtendedColumnFilter<TData>[],
  signal: AbortSignal,
) {
  const table = read()
  const { columnFilters, globalFilter } = table.state
  const old = stateKeys({ columnFilters, globalFilter })
  // At once, so the check below seldom has to wait.
  const wanted = stateKeys(flushSync(() => setTableFilters(table, filters)))
  const end = Date.now() + WRITE_TIMEOUT
  const changed = (["columnFilters", "globalFilter"] as const).filter(
    slice => wanted[slice] !== old[slice],
  )
  for (;;) {
    const now = stateKeys(read().state)
    const isTaken = changed.every(slice => now[slice] === wanted[slice])
    if (isTaken && !signal.aborted) return true
    if (signal.aborted || Date.now() >= end) {
      const isOurs = (slice: (typeof changed)[number]) =>
        changed.includes(slice) &&
        (now[slice] === wanted[slice] || now[slice] === old[slice])
      if (isOurs("columnFilters")) read().setColumnFilters(columnFilters)
      if (isOurs("globalFilter")) read().setGlobalFilter(globalFilter)
      return false
    }
    await new Promise(resolve => setTimeout(resolve, 20))
  }
}

export function useFilterPrompt<TData extends RowData>({
  table,
  models,
  filters: controlledFilters,
  onFiltersChange,
}: UseFilterPromptOptions<TData>): FilterPromptState {
  const [setup, setSetup] = React.useState<FilterPromptSetup>("checking")
  const [model, setModel] = React.useState<FilterPromptModel>()
  const [progress, setProgress] = React.useState(0)
  const [setupError, setSetupError] = React.useState<string>()
  const [isAsking, setIsAsking] = React.useState(false)
  const [outcome, setOutcome] = React.useState<FilterPromptOutcome>()
  const [undoStep, setUndoStep] = React.useState<{
    run: () => void
    /** The filters this step undoes; any other change ends it. */
    after: string
  }>()

  // Answers arrive after later renders: read the latest table and props then.
  const latest = React.useRef({ table, controlledFilters, onFiltersChange })
  React.useLayoutEffect(() => {
    latest.current = { table, controlledFilters, onFiltersChange }
  })
  const readFilters = React.useCallback(
    () =>
      latest.current.controlledFilters ??
      filtersFromTable(latest.current.table),
    [],
  )

  /* ------------------------------ Picking a model ------------------------------ */

  // Goes up when the models change or the user cancels: a download that ends
  // after that must not choose the model any more.
  const selection = React.useRef(0)
  // A model that failed to start is passed over for the next one.
  const failed = React.useRef(new Set<FilterPromptModel>())
  const running = React.useRef<{
    model: FilterPromptModel
    controller: AbortController
    done: Promise<void>
    release?: () => void
  }>(undefined)
  const question = React.useRef<AbortController>(undefined)

  const pick = React.useCallback(async () => {
    const usable = models.filter(m => !failed.current.has(m))
    const states = await Promise.all(
      usable.map(m => m.availability().catch(() => "unavailable" as const)),
    )
    const ready = states.indexOf("ready")
    const next = ready >= 0 ? ready : states.indexOf("downloadable")
    return next < 0 ? undefined : { model: usable[next]!, state: states[next]! }
  }, [models])

  const stopModel = React.useCallback(() => {
    running.current?.controller.abort()
    running.current?.release?.()
    running.current = undefined
  }, [])

  React.useEffect(() => {
    let isCurrent = true
    selection.current++
    failed.current.clear()
    setSetup("checking")
    void pick().then(picked => {
      if (!isCurrent) return
      setModel(picked?.model)
      setSetup(
        !picked
          ? "unavailable"
          : picked.state === "ready"
            ? "ready"
            : "downloadable",
      )
    })
    return () => {
      isCurrent = false
      question.current?.abort()
      stopModel()
    }
  }, [pick, stopModel])

  /** Downloads or loads the model, once. */
  const start = React.useCallback((target: FilterPromptModel) => {
    if (running.current?.model === target) return running.current.done
    const controller = new AbortController()
    const { table } = latest.current
    const { messages } = createFilterPromptRequest<TData>({
      prompt: "",
      columns: describeColumns(table),
      filters: [],
      today: new Date(),
    })
    const begin = async () => {
      const release = await target.start?.({
        messages: messages.slice(0, -1),
        signal: controller.signal,
        onProgress: fraction => {
          if (!controller.signal.aborted) setProgress(fraction)
        },
      })
      if (controller.signal.aborted) {
        release?.()
        throw controller.signal.reason
      }
      if (running.current === run) run.release = release
    }
    const run: NonNullable<typeof running.current> = {
      model: target,
      controller,
      done: Promise.resolve(),
    }
    running.current = run
    run.done = begin()
    // A failed start must not stay: the next try begins again.
    run.done.catch(() => {
      if (running.current === run) running.current = undefined
    })
    return run.done
  }, [])

  const download = React.useCallback(() => {
    if (!model) return
    setSetup("loading")
    setSetupError(undefined)
    setProgress(0)
    const started = ++selection.current
    const isCurrent = () => selection.current === started
    start(model).then(
      () => {
        if (isCurrent()) setSetup("ready")
      },
      async error => {
        if (!isCurrent()) return
        failed.current.add(model)
        setSetupError(`${model.name} did not start: ${messageOf(error)}`)
        const next = await pick()
        if (!isCurrent()) return
        // Nothing else to try: offer the same one again.
        if (!next) failed.current.delete(model)
        setModel(next?.model ?? model)
        setSetup(next?.state === "ready" ? "ready" : "downloadable")
      },
    )
  }, [model, pick, start])

  const cancelDownload = React.useCallback(() => {
    selection.current++
    stopModel()
    setProgress(0)
    setSetup("downloadable")
  }, [stopModel])

  const warmUp = React.useCallback(() => {
    // A failure here shows when a question is asked.
    if (model && setup === "ready") start(model).catch(() => {})
  }, [model, setup, start])

  /* ----------------------------------- Asking ---------------------------------- */

  const stop = React.useCallback(() => question.current?.abort(), [])

  const ask = React.useCallback(
    async (prompt: string) => {
      if (!model || setup !== "ready" || question.current || !prompt.trim())
        return false
      const controller = new AbortController()
      question.current = controller
      setIsAsking(true)
      setOutcome(undefined)
      // Ends the wait at once, whatever the model does with its signal.
      const stopped = new Promise<never>((_, reject) =>
        controller.signal.addEventListener("abort", () =>
          reject(controller.signal.reason),
        ),
      )
      const readState = () => {
        const { table, onFiltersChange } = latest.current
        const other = onFiltersChange ? "" : readOtherFilters(table)
        return JSON.stringify([readFilters(), other])
      }
      const finish = (
        next: Omit<FilterPromptOutcome, "added" | "removed"> &
          Partial<FilterPromptOutcome>,
      ) => setOutcome({ added: [], removed: [], ...next })
      try {
        const columns = describeColumns(latest.current.table)
        const before = readFilters()
        const stateBefore = readState()
        const today = new Date()
        const { messages } = createFilterPromptRequest({
          prompt,
          columns,
          filters: before,
          today,
        })
        await Promise.race([start(model), stopped])
        const answer = await Promise.race([
          model.generate(messages, { signal: controller.signal }),
          stopped,
        ])
        controller.signal.throwIfAborted()
        // The answer is the whole list, so it must not undo a change the user
        // made by hand in the meantime.
        if (readState() !== stateBefore)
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
        const { table, onFiltersChange } = latest.current
        const { columnFilters, globalFilter } = table.state
        const { shouldUseGlobalFilter } = processFiltersForLogic(result.filters)
        // Rows still waiting for a value never reach the table.
        const ready = getValidFilters(result.filters)
        const after = onFiltersChange
          ? filtersKey(result.filters)
          : filtersKey(ready) +
            otherFiltersKey(
              shouldUseGlobalFilter ? "" : searchOf(globalFilter),
              columnFiltersWithoutRow(table, new Set(ready.map(f => f.id))),
            )
        if (onFiltersChange) onFiltersChange(result.filters)
        else {
          const isWritten = await writeFilters(
            () => latest.current.table,
            result.filters,
            controller.signal,
          )
          if (!isWritten) {
            controller.signal.throwIfAborted()
            throw new Error("This table does not let its filters change.")
          }
        }
        const { added, removed } = diffFilters(before, result.filters)
        finish({
          status: "applied",
          added: added.map(filter => formatFilter(filter, columns)),
          removed: removed.map(filter => formatFilter(filter, columns)),
        })
        setUndoStep({
          after,
          run: () => {
            const { table, onFiltersChange } = latest.current
            if (onFiltersChange) onFiltersChange(before)
            else {
              // The state itself, so a text search the change replaced returns.
              table.setColumnFilters(columnFilters)
              table.setGlobalFilter(globalFilter)
            }
            setOutcome(undefined)
            setUndoStep(undefined)
          },
        })
        return true
      } catch (error) {
        if (!controller.signal.aborted)
          finish({ status: "failed", error: messageOf(error) })
        return false
      } finally {
        if (question.current === controller) question.current = undefined
        setIsAsking(false)
      }
    },
    [model, readFilters, setup, start],
  )

  const shown = controlledFilters ?? filtersFromTable(table)
  const canUndo =
    undoStep !== undefined &&
    !isAsking &&
    filtersKey(shown) + (onFiltersChange ? "" : readOtherFilters(table)) ===
      undoStep.after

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
    stop,
    outcome,
    undo: canUndo ? undoStep.run : undefined,
  }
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
