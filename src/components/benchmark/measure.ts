/** Turns frame times and paint times into the numbers the benchmark shows. */

export type StepKind = "scroll" | "action"
export type Grade = "good" | "fair" | "poor"

export interface StepResult {
  id: string
  label: string
  kind: StepKind
  /** Time between frames while the step ran, in ms, in order. */
  frames: number[]
  /** Frames drawn per second. */
  fps: number
  /** Share of the screen's frames that were missed, 0 to 1. */
  dropped: number
  slowest: number
  /** Actions only: ms from the command to the next paint, median of its runs. */
  response: number | null
  grade: Grade
}

export function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = sorted.length >> 1
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2
}

/** `interval` is the screen's own time per frame: 16.7ms at 60 Hz. */
export function frameStats(frames: number[], interval: number) {
  const total = frames.reduce((sum, ms) => sum + ms, 0)
  const missed = frames.reduce(
    (sum, ms) => sum + Math.max(0, Math.round(ms / interval) - 1),
    0,
  )
  return {
    fps: (1000 * frames.length) / total,
    dropped: missed / (missed + frames.length),
    slowest: Math.max(...frames),
  }
}

/**
 * Scrolling is graded by the frames it missed. Actions use the limits of
 * Interaction to Next Paint: 200ms is good, over 500ms is poor.
 */
export function grade(dropped: number, response: number | null): Grade {
  const [value, good, fair] =
    response === null ? [dropped, 0.05, 0.25] : [response, 200, 500]
  return value <= good ? "good" : value <= fair ? "fair" : "poor"
}

export const GRADE_LABELS: Record<StepKind, Record<Grade, string>> = {
  scroll: { good: "Smooth", fair: "Some dropped frames", poor: "Choppy" },
  action: { good: "Fast", fair: "OK", poor: "Slow" },
}

/** At most `size` bars, each the slowest frame of its slice: none is hidden. */
export function toBars(frames: number[], size: number) {
  const slice = Math.max(1, frames.length / size)
  return Array.from({ length: Math.min(size, frames.length) }, (_, i) =>
    Math.max(
      ...frames.slice(Math.floor(i * slice), Math.floor((i + 1) * slice)),
    ),
  )
}

export const formatMs = (ms: number) => `${Math.round(ms)} ms`

export const formatSpeed = (step: StepResult) =>
  step.response === null
    ? `${Math.round(step.fps)} fps`
    : formatMs(step.response)
