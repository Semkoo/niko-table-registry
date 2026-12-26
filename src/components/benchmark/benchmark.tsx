import * as React from "react"
import {
  CircleCheckIcon,
  CopyIcon,
  PlayIcon,
  SquareIcon,
  TriangleAlertIcon,
  CircleXIcon,
} from "lucide-react"
import { BASES, useBase } from "@/components/markdown/base-switch/bases"
import {
  formatMs,
  formatSpeed,
  GRADE_LABELS,
  median,
  toBars,
  type Grade,
  type StepResult,
} from "@/components/benchmark/measure"
import { runBenchmark, type RunResults } from "@/components/benchmark/run"
import { STEPS, VIEWS, type View } from "@/components/benchmark/steps"
import { Button } from "@/components/ui/button"
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard"
import { useIsMobile } from "@/hooks/use-mobile"
import { cn } from "@/lib/utils"

const ROW_COUNTS = [10_000, 100_000, 500_000, 1_000_000]
/** A phone browser runs out of memory past this many rows. */
const MAX_PHONE_ROWS = 100_000
const COMPACT = new Intl.NumberFormat("en-US", { notation: "compact" })

const OTHER_FRAMEWORKS = { vue: "Vue", svelte: "Svelte" }
export type OtherFramework = keyof typeof OTHER_FRAMEWORKS

interface Run extends RunResults {
  rows: number
}

type Status =
  | { state: "idle"; message?: string }
  | { state: "loading" }
  | { state: "running"; index: number }

interface BenchmarkContextValue {
  /** Whose table runs; React's when left out. */
  framework?: OtherFramework
  view: View
  setView: (view: View) => void
  rows: number
  setRows: (rows: number) => void
  status: Status
  /** The runs of the view on screen, one per base and row count, last one last. */
  runs: Run[]
  /** The last of them. */
  run: Run | undefined
  start: () => void
  stop: () => void
  frameRef: React.RefObject<HTMLIFrameElement | null>
}

const BenchmarkContext = React.createContext<BenchmarkContextValue | null>(null)

function useBenchmark() {
  const context = React.useContext(BenchmarkContext)
  if (!context) throw new Error("Benchmark pieces must be inside <Benchmark>.")
  return context
}

const HIDDEN = "Stopped, because this tab was in the background. Run it again."

/** Holds the picks and the runs; nest the pieces below in it. */
export function Benchmark({
  framework,
  children,
}: {
  framework?: OtherFramework
  children: React.ReactNode
}) {
  const isMobile = useIsMobile()
  const [view, setView] = React.useState<View>("table")
  const [pickedRows, setRows] = React.useState<number | null>(null)
  const [status, setStatus] = React.useState<Status>({ state: "idle" })
  const [runs, setRuns] = React.useState<Record<View, Run[]>>({
    table: [],
    grid: [],
  })
  const frameRef = React.useRef<HTMLIFrameElement>(null)
  const controller = React.useRef<AbortController>(null)
  const rows = pickedRows ?? (isMobile ? 10_000 : 100_000)

  const stop = React.useCallback(() => controller.current?.abort(), [])
  // Picking another base swaps the table, so a run on the old one ends.
  const base = useBase()
  React.useEffect(() => stop, [stop, base])

  const start = React.useCallback(async () => {
    const frameElement = frameRef.current
    if (!frameElement) return
    const { signal } = (controller.current = new AbortController())
    // Browsers pause frames in a background tab, so the numbers would be wrong.
    const onHidden = () => controller.current?.abort(HIDDEN)
    document.addEventListener("visibilitychange", onHidden, { signal })
    setStatus({ state: "loading" })
    let message: string | undefined
    try {
      await runBenchmark({
        frameElement,
        steps: STEPS[view],
        rows,
        signal,
        onStep: index => setStatus({ state: "running", index }),
        onResults: results =>
          setRuns(prev => ({
            ...prev,
            [view]: [
              ...prev[view].filter(
                run => run.base !== results.base || run.rows !== rows,
              ),
              { ...results, rows },
            ],
          })),
      })
    } catch (error) {
      // Half a run says little: back to the runs that finished.
      setRuns(prev => ({ ...prev, [view]: runs[view] }))
      if (!signal.aborted) {
        console.error(error)
        message = "The benchmark hit an error. Reload the page and try again."
      } else if (signal.reason === HIDDEN) message = HIDDEN
    } finally {
      document.removeEventListener("visibilitychange", onHidden)
      setStatus({ state: "idle", message })
    }
  }, [rows, view, runs])

  const value = React.useMemo(
    () => ({
      framework,
      view,
      setView,
      rows,
      setRows,
      status,
      runs: runs[view],
      run: runs[view].at(-1),
      start,
      stop,
      frameRef,
    }),
    [framework, view, rows, status, runs, start, stop],
  )
  return (
    <BenchmarkContext.Provider value={value}>
      {children}
    </BenchmarkContext.Provider>
  )
}

/** Niko Table | Niko Grid. */
export function BenchmarkViews() {
  const { view, setView, status } = useBenchmark()
  return (
    <div className="nt-switch" role="group" aria-label="What to measure">
      {(Object.keys(VIEWS) as View[]).map(value => (
        <button
          key={value}
          type="button"
          aria-pressed={value === view}
          disabled={status.state !== "idle"}
          onClick={() => setView(value)}
        >
          {VIEWS[value].label}
        </button>
      ))}
    </div>
  )
}

/** 10K | 100K | 500K | 1M rows; a phone gets the first two. */
export function BenchmarkRows() {
  const { rows, setRows, status } = useBenchmark()
  return (
    <div className="flex items-center gap-2">
      <div className="nt-switch" role="group" aria-label="Number of rows">
        {ROW_COUNTS.map(count => (
          <button
            key={count}
            type="button"
            className={count > MAX_PHONE_ROWS ? "max-md:hidden" : undefined}
            aria-pressed={count === rows}
            disabled={status.state !== "idle"}
            onClick={() => setRows(count)}
          >
            {COMPACT.format(count)}
          </button>
        ))}
      </div>
      <span className="text-sm text-muted-foreground">rows</span>
    </div>
  )
}

/** The base on screen, as on every live preview: BasePreview writes it here. */
export function BenchmarkBase() {
  return (
    <span
      className="nt-bar-base"
      data-preview-base-label
      title="The base this benchmark runs on"
      // The iframe may write its base before this page hydrates.
      suppressHydrationWarning
    >
      Base UI
    </span>
  )
}

export function BenchmarkRunButton() {
  const { status, start, stop } = useBenchmark()
  return status.state === "idle" ? (
    <Button onClick={start}>
      <PlayIcon />
      Run benchmark
    </Button>
  ) : (
    <Button variant="outline" onClick={stop}>
      <SquareIcon />
      Stop
    </Button>
  )
}

/** What is happening now, also read out by a screen reader. */
export function BenchmarkProgress() {
  const { view, rows, status, run } = useBenchmark()
  const steps = STEPS[view]
  let text = "Takes about 15 seconds. Keep this tab in view."
  if (status.state === "loading")
    text = `Loading ${rows.toLocaleString("en-US")} rows…`
  else if (status.state === "running")
    text = `${status.index + 1} of ${steps.length}: ${steps[status.index].label}`
  else if (status.message) text = status.message
  else if (run) text = "Done. The table is yours: scroll it and try it."
  return (
    <p role="status" className="text-sm text-muted-foreground tabular-nums">
      {text}
    </p>
  )
}

/**
 * The live table or grid the steps run on, in an iframe with a bare page: the
 * docs site's own styles and scripts do not count.
 */
export function BenchmarkStage() {
  const { framework, view, status, frameRef } = useBenchmark()
  return (
    <iframe
      key={view}
      ref={frameRef}
      src={`/view/${framework ? `${framework}/` : ""}benchmark-${view}`}
      title={`${VIEWS[view].label} benchmark`}
      // Hands off while it runs: a stray wheel or click would skew the numbers.
      inert={status.state !== "idle"}
      // The page inside sets the exact height.
      style={{ height: 520 }}
      className="nt-stage block w-full"
    />
  )
}

const BARS = 48
/** A bar this tall fills the strip: anyone notices a 100ms hitch. */
const FULL_BAR_MS = 100

/** One bar per moment of the step: taller is slower, amber missed frames. */
function FrameStrip({
  frames,
  interval,
}: {
  frames: number[]
  interval: number
}) {
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${BARS * 4} 24`}
      preserveAspectRatio="none"
      className="h-6 w-full min-w-32"
    >
      {toBars(frames, BARS).map((ms, i) => {
        const height = Math.max(2, Math.min(1, ms / FULL_BAR_MS) * 24)
        return (
          <rect
            key={i}
            x={i * 4}
            y={24 - height}
            width={2.5}
            height={height}
            className={
              ms > interval * 1.5 ? "fill-warning" : "fill-muted-foreground/50"
            }
          />
        )
      })}
    </svg>
  )
}

const GRADE_ICONS: Record<Grade, React.ReactElement> = {
  good: <CircleCheckIcon className="text-success" aria-hidden />,
  fair: <TriangleAlertIcon className="text-warning" aria-hidden />,
  poor: <CircleXIcon className="text-destructive" aria-hidden />,
}

function ResultRow({
  result,
  interval,
}: {
  result: StepResult
  interval: number
}) {
  return (
    <tr className="border-t border-border">
      <th scope="row" className="py-2.5 pr-3 text-left font-medium">
        {result.label}
      </th>
      <td className="w-1/3 px-3 max-md:hidden">
        <FrameStrip frames={result.frames} interval={interval} />
      </td>
      <td className="px-3 text-right whitespace-nowrap tabular-nums">
        {formatSpeed(result)}
      </td>
      <td className="px-3 text-right whitespace-nowrap text-muted-foreground tabular-nums max-sm:hidden">
        {formatMs(result.slowest)}
      </td>
      <td className="py-2.5 pl-3">
        <span className="flex items-center gap-1.5 [&_svg]:size-4 [&_svg]:shrink-0">
          {GRADE_ICONS[result.grade]}
          {GRADE_LABELS[result.kind][result.grade]}
        </span>
      </td>
    </tr>
  )
}

/** What a run ran on: a base of the React version, or another framework. */
const baseLabel = (base: string) =>
  BASES.find(({ value }) => value === base)?.label ??
  OTHER_FRAMEWORKS[base as OtherFramework]

const describeRun = (view: View, run: Run) =>
  `${VIEWS[view].label}, ${run.rows.toLocaleString("en-US")} rows, ${baseLabel(run.base)}, ${Math.round(1000 / run.interval)} Hz screen`

/** The last run's numbers, filled in step by step. */
export function BenchmarkResults({ children }: { children?: React.ReactNode }) {
  const { view, run, status } = useBenchmark()
  if (!run?.results.length) return null
  const { results, interval } = run
  const good = results.filter(result => result.grade === "good").length
  const responses = results.flatMap(({ response }) => response ?? [])
  return (
    <section
      aria-labelledby="benchmark-results"
      className="space-y-4 border-t border-border p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="benchmark-results" className="text-lg font-semibold">
            {good} of {results.length} steps smooth or fast
            {responses.length > 0
              ? `, ${formatMs(median(responses))} typical response`
              : null}
          </h3>
          <p className="text-sm text-muted-foreground">
            {describeRun(view, run)}
          </p>
        </div>
        {status.state === "idle" ? children : null}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-muted-foreground">
            <tr>
              <th scope="col" className="pr-3 pb-2 text-left font-normal">
                Step
              </th>
              <th
                scope="col"
                className="px-3 pb-2 text-left font-normal max-md:hidden"
              >
                Every frame
              </th>
              <th scope="col" className="px-3 pb-2 text-right font-normal">
                Speed
              </th>
              <th
                scope="col"
                className="px-3 pb-2 text-right font-normal max-sm:hidden"
              >
                Slowest frame
              </th>
              <th scope="col" className="pb-2 pl-3 text-left font-normal">
                Feels
              </th>
            </tr>
          </thead>
          <tbody>
            {results.map(result => (
              <ResultRow key={result.id} result={result} interval={interval} />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/** Every finished run side by side, once there are two to compare. */
export function BenchmarkCompare() {
  const { view, runs } = useBenchmark()
  const steps = STEPS[view]
  const finished = runs.filter(run => run.results.length === steps.length)
  if (finished.length < 2) return null
  return (
    <section
      aria-labelledby="benchmark-compare"
      className="space-y-4 border-t border-border p-4 sm:p-5"
    >
      <h3 id="benchmark-compare" className="text-lg font-semibold">
        Your runs, side by side
      </h3>
      {/* relative: else the sr-only words escape this box and widen the page. */}
      <div className="relative overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-muted-foreground">
            <tr>
              <th scope="col" className="pr-3 pb-2 text-left font-normal">
                Step
              </th>
              {finished.map(run => (
                <th
                  key={`${run.base}-${run.rows}`}
                  scope="col"
                  className="px-3 pb-2 text-right font-normal whitespace-nowrap"
                >
                  {baseLabel(run.base)}, {COMPACT.format(run.rows)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {steps.map((step, i) => (
              <tr key={step.id} className="border-t border-border">
                <th scope="row" className="py-2.5 pr-3 text-left font-medium">
                  {step.label}
                </th>
                {finished.map(run => {
                  const result = run.results[i]
                  return (
                    <td key={`${run.base}-${run.rows}`} className="px-3">
                      <span className="flex items-center justify-end gap-1.5 whitespace-nowrap tabular-nums [&_svg]:size-4 [&_svg]:shrink-0">
                        {formatSpeed(result)}
                        {GRADE_ICONS[result.grade]}
                        <span className="sr-only">
                          {GRADE_LABELS[result.kind][result.grade]}
                        </span>
                      </span>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function toMarkdown(view: View, run: Run) {
  return [
    describeRun(view, run),
    "",
    "| Step | Speed | Slowest frame | Feels |",
    "| --- | --- | --- | --- |",
    ...run.results.map(
      result =>
        `| ${result.label} | ${formatSpeed(result)} | ${formatMs(result.slowest)} | ${GRADE_LABELS[result.kind][result.grade]} |`,
    ),
  ].join("\n")
}

/** Copies the results as a Markdown table, for an issue or a chat. */
export function BenchmarkCopyButton() {
  const { view, run } = useBenchmark()
  const { isCopied, copyToClipboard } = useCopyToClipboard()
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => run && copyToClipboard(toMarkdown(view, run))}
    >
      <CopyIcon />
      {isCopied ? "Copied" : "Copy results"}
    </Button>
  )
}

/** The bar above the stage: picks on the left, Run on the right. */
export function BenchmarkToolbar({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3 border-b border-border p-3 sm:px-5",
        className,
      )}
      {...props}
    />
  )
}
