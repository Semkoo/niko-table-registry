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

// Filters from plain language: `TableFilterPrompt` holds the state, and the
// pieces inside it read it from context. Nest the ones you want.

import type { RowData } from "@tanstack/react-table"
import { ArrowUp, Sparkles, Square, Undo2 } from "lucide-react"
import * as React from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"
import { registerComponentFeatures } from "../config/feature-detection"
import {
  useFilterPrompt,
  type FilterPromptState,
  type UseFilterPromptOptions,
} from "../hooks/use-filter-prompt"

interface FilterPromptContextValue extends FilterPromptState {
  inputRef: React.RefObject<HTMLInputElement | null>
}

const FilterPromptContext =
  React.createContext<FilterPromptContextValue | null>(null)

/** The prompt's state, for your own pieces inside `TableFilterPrompt`. */
export function useFilterPromptContext() {
  const context = React.useContext(FilterPromptContext)
  if (!context)
    throw new Error("Filter prompt pieces must be inside <TableFilterPrompt>.")
  return context
}

/** The longest request: more would not fit a small model. */
const MAX_PROMPT_LENGTH = 300

export interface TableFilterPromptProps<TData extends RowData>
  extends UseFilterPromptOptions<TData>, React.ComponentProps<"div"> {}

/**
 * Lets users describe filters in their own words. A model turns the words into
 * the same filters the filter menu makes, on top of the ones already on.
 *
 * @example
 * <TableFilterPrompt table={table} models={models}>
 *   <TableFilterPromptInput />
 *   <TableFilterPromptSetup />
 *   <TableFilterPromptStatus />
 * </TableFilterPrompt>
 */
export function TableFilterPrompt<TData extends RowData>({
  table,
  models,
  filters,
  onFiltersChange,
  className,
  children,
  ...props
}: TableFilterPromptProps<TData>) {
  const state = useFilterPrompt({ table, models, filters, onFiltersChange })
  const inputRef = React.useRef<HTMLInputElement>(null)
  return (
    <FilterPromptContext.Provider value={{ ...state, inputRef }}>
      <div className={cn("flex w-full flex-col gap-2", className)} {...props}>
        {children}
      </div>
    </FilterPromptContext.Provider>
  )
}

/** The text box. Gone when no model works in this browser. */
export function TableFilterPromptInput({
  placeholder = "Describe the rows you want, e.g. price under 100",
  className,
}: {
  placeholder?: string
  className?: string
}) {
  const { setup, ask, isAsking, stop, warmUp, inputRef } =
    useFilterPromptContext()
  const [prompt, setPrompt] = React.useState("")
  if (setup === "unavailable") return null
  const isReady = setup === "ready"
  const submit = () => {
    const asked = prompt
    void ask(asked).then(isApplied => {
      // Keep the text when it did not work, to edit and try again.
      if (isApplied) setPrompt(now => (now === asked ? "" : now))
    })
  }

  // Not a form: a table can sit inside the page's own, and forms cannot nest.
  return (
    <div className={cn("relative flex w-full items-center", className)}>
      <Sparkles
        className={cn(
          "pointer-events-none absolute left-3 size-4 text-muted-foreground",
          !isReady && "opacity-50",
        )}
        aria-hidden="true"
      />
      <Input
        ref={inputRef}
        value={prompt}
        onChange={event => setPrompt(event.target.value)}
        onKeyDown={event => {
          if (event.key !== "Enter") return
          // Enter also picks a word in Japanese or Chinese input. Safari
          // reports that one only by its key code.
          if (event.nativeEvent.isComposing || event.keyCode === 229) return
          event.preventDefault()
          submit()
        }}
        enterKeyHint="go"
        onFocus={warmUp}
        placeholder={
          isReady || setup === "checking"
            ? placeholder
            : "Needs an AI model first"
        }
        aria-label="Describe the filters you want"
        maxLength={MAX_PROMPT_LENGTH}
        autoComplete="off"
        disabled={!isReady}
        className="pr-10 pl-9"
      />
      {isAsking ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={stop}
          aria-label="Stop"
          className="absolute right-1 size-7"
        >
          <Square className="size-3 fill-current" aria-hidden="true" />
        </Button>
      ) : (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={submit}
          isDisabled={!isReady || !prompt.trim()}
          aria-label="Apply filters"
          className="absolute right-1 size-7"
        >
          <ArrowUp className="size-4" aria-hidden="true" />
        </Button>
      )}
    </div>
  )
}

/**
 * Shown until a model is ready: asks before a download, shows its progress and
 * says when none works here. `children` show with it; use them to say how to
 * connect another model.
 */
export function TableFilterPromptSetup({
  className,
  children,
}: {
  className?: string
  children?: React.ReactNode
}) {
  const {
    setup,
    model,
    progress,
    setupError,
    download,
    cancelDownload,
    inputRef,
  } = useFilterPromptContext()
  // The button goes when the model is ready: take its focus to the prompt.
  const isOnButton = React.useRef(false)
  React.useEffect(() => {
    if (setup !== "ready" || !isOnButton.current) return
    isOnButton.current = false
    inputRef.current?.focus()
  }, [setup, inputRef])
  if (setup === "checking" || setup === "ready") return null
  const percent = Math.round(progress * 100)
  const isLoading = setup === "loading"

  return (
    <div
      className={cn(
        "flex flex-col gap-2 text-sm text-muted-foreground",
        className,
      )}
    >
      {setupError ? (
        <p role="alert" className="break-words text-destructive">
          {setupError}
        </p>
      ) : null}
      {setup === "unavailable" ? (
        <p>
          Filtering with words needs an AI model, and this browser or device
          cannot run one.
        </p>
      ) : null}
      {isLoading ? (
        <Progress value={percent} aria-label="Model download progress" />
      ) : null}
      {setup === "unavailable" ? null : (
        <div
          className={cn(
            "flex items-center gap-2",
            isLoading ? "flex-row-reverse justify-between" : "flex-wrap",
          )}
        >
          {/* One button for both, so it keeps the keyboard focus. */}
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="text-foreground"
            onClick={isLoading ? cancelDownload : download}
            onFocus={() => {
              isOnButton.current = true
            }}
            onBlur={event => {
              // Leaving the window is not leaving the button.
              isOnButton.current =
                document.activeElement === event.currentTarget
            }}
          >
            {isLoading ? "Cancel" : "Download the model"}
          </Button>
          {isLoading ? (
            <p className="min-w-0">
              <span aria-live="polite">
                {model?.name} is downloading. This happens once.
              </span>{" "}
              <span className="tabular-nums">{percent}%</span>
            </p>
          ) : (
            <p className="min-w-0">
              {[model?.name, model?.downloadSize, "one-time download"]
                .filter(Boolean)
                .join(" • ")}
            </p>
          )}
        </div>
      )}
      {children}
    </div>
  )
}

/** Says what the last request changed, with Undo: a model can misread. */
export function TableFilterPromptStatus({ className }: { className?: string }) {
  const { isAsking, outcome, undo, inputRef } = useFilterPromptContext()
  const applied = outcome?.status === "applied" ? outcome : undefined
  return (
    <div
      className={cn(
        "flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground empty:hidden",
        className,
      )}
    >
      <p role="status" className="min-w-0 break-words empty:hidden">
        {isAsking ? "Working out the filters…" : null}
        {applied?.added.length ? `Added: ${applied.added.join("; ")}. ` : null}
        {applied?.removed.length
          ? `Removed: ${applied.removed.join("; ")}.`
          : null}
        {applied && !applied.added.length && !applied.removed.length
          ? "Changed how the filters combine."
          : null}
        {outcome?.status === "unchanged"
          ? "The filters already do that."
          : null}
        {outcome?.status === "not-understood"
          ? "Could not turn that into a filter. Try naming a column and a value."
          : null}
        {outcome?.status === "failed"
          ? `Something went wrong: ${outcome.error}`
          : null}
      </p>
      {undo ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-2 h-7 px-2"
          onClick={() => {
            undo()
            // This button is about to go: keep the keyboard in the prompt.
            inputRef.current?.focus()
          }}
        >
          <Undo2 className="size-3.5" aria-hidden="true" />
          Undo
        </Button>
      ) : null}
    </div>
  )
}

TableFilterPrompt.displayName = "TableFilterPrompt"
// An add-on: it turns filtering on itself, so core does not need to know it.
registerComponentFeatures("TableFilterPrompt", { enableFilters: true })
TableFilterPromptInput.displayName = "TableFilterPromptInput"
TableFilterPromptSetup.displayName = "TableFilterPromptSetup"
TableFilterPromptStatus.displayName = "TableFilterPromptStatus"
