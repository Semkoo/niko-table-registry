import {
  frameStats,
  grade,
  median,
  type StepResult,
} from "@/components/benchmark/measure"
import type { Step } from "@/components/benchmark/steps"

const SCROLL_MS = 1_500
/** Kept recording after an action: late work (filter counts) shows up here. */
const SETTLE_MS = 250

/** The next frame's timestamp; rejects as soon as the run is stopped. */
function frame(signal: AbortSignal) {
  return new Promise<number>((resolve, reject) => {
    signal.throwIfAborted()
    const stop = () => {
      cancelAnimationFrame(id)
      reject(signal.reason)
    }
    const id = requestAnimationFrame(time => {
      signal.removeEventListener("abort", stop)
      resolve(time)
    })
    signal.addEventListener("abort", stop, { once: true })
  })
}

async function wait(ms: number, signal: AbortSignal) {
  const start = await frame(signal)
  while ((await frame(signal)) - start < ms);
}

/** Resolves once the frame that shows the latest render has been painted. */
async function painted(signal: AbortSignal) {
  await frame(signal)
  await new Promise(resolve => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = resolve
    port2.postMessage(null)
  })
}

/** Records the time between frames until the returned function is called. */
function recordFrames() {
  const times: number[] = []
  let id = requestAnimationFrame(function tick(time) {
    times.push(time)
    id = requestAnimationFrame(tick)
  })
  return () => {
    cancelAnimationFrame(id)
    return times.slice(1).map((time, i) => time - times[i])
  }
}

/** Runs a command in the table or grid on screen. */
function send(stage: Document, [name, value]: [string, unknown?]) {
  let handled = false
  for (const target of stage.querySelectorAll("[data-benchmark-target]"))
    handled =
      !target.dispatchEvent(
        new CustomEvent("benchmark", {
          detail: { name, value },
          cancelable: true,
        }),
      ) || handled
  if (!handled) throw new Error(`Nothing on the page runs "${name}"`)
}

/** Waits for the frame, and in it for the picked base's copy. */
async function loaded(frameElement: HTMLIFrameElement, signal: AbortSignal) {
  for (;;) {
    const stage = frameElement.contentDocument
    const preview = stage?.querySelector<HTMLElement>("[data-preview-base]")
    const base = preview?.dataset.previewBase
    if (stage && base && preview.querySelector("[data-benchmark-target]"))
      return { stage, base }
    await frame(signal)
  }
}

async function runStep(
  step: Step,
  stage: Document,
  interval: number,
  signal: AbortSignal,
): Promise<StepResult> {
  const scroller = stage.querySelector<HTMLElement>(
    '[data-slot="table-container"]',
  )
  if (!scroller) throw new Error("The benchmark table has no scroll box")
  scroller.scrollTo({ top: 0, left: 0, behavior: "instant" })
  await wait(SETTLE_MS, signal)

  const responses: number[] = []
  const stopRecording = recordFrames()
  let frames: number[]
  try {
    if (step.scrollTo) {
      const start = await frame(signal)
      for (let ms = 0; ms < SCROLL_MS; ms = (await frame(signal)) - start) {
        const to = step.scrollTo(ms / SCROLL_MS, ms / 1000, {
          top: scroller.scrollHeight - scroller.clientHeight,
          left: scroller.scrollWidth - scroller.clientWidth,
        })
        scroller.scrollTo({ ...to, behavior: "instant" })
      }
    }
    for (const command of step.commands ?? []) {
      const start = performance.now()
      send(stage, command)
      await painted(signal)
      responses.push(performance.now() - start)
      await wait(SETTLE_MS, signal)
    }
  } finally {
    frames = stopRecording()
  }
  if (step.after) send(stage, step.after)

  const stats = frameStats(frames, interval)
  const response = responses.length ? median(responses) : null
  return {
    id: step.id,
    label: step.label,
    kind: step.kind,
    frames,
    ...stats,
    response,
    grade: grade(stats.dropped, response),
  }
}

/** What a run measured so far, on which base and screen. */
export interface RunResults {
  base: string
  /** The screen's own time per frame, in ms. */
  interval: number
  results: StepResult[]
}

/** Loads `rows` rows, then runs every step in turn. */
export async function runBenchmark({
  frameElement,
  steps,
  rows,
  signal,
  onStep,
  onResults,
}: {
  /** The iframe the table or grid is in. */
  frameElement: HTMLIFrameElement
  steps: Step[]
  rows: number
  signal: AbortSignal
  onStep: (index: number) => void
  onResults: (run: RunResults) => void
}) {
  const { stage, base } = await loaded(frameElement, signal)
  // Read while nothing happens.
  const stopRecording = recordFrames()
  await wait(400, signal)
  const interval = median(stopRecording())
  const results: StepResult[] = []

  // A frame first, so "Loading rows" is on screen before the page is busy.
  await painted(signal)
  send(stage, ["rows", rows])
  await wait(500, signal)

  for (const [index, step] of steps.entries()) {
    onStep(index)
    results.push(await runStep(step, stage, interval, signal))
    onResults({ base, interval, results: [...results] })
  }
}
