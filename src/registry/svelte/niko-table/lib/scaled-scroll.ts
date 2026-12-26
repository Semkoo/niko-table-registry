/**
 * The maths of scrolling a list that is taller than a browser lets an element
 * be. `use-row-virtualizer.svelte.ts` uses it.
 */

/**
 * Tallest scroll content we ever render. Chrome caps an element at about
 * 33.5M px and Firefox at about 17.9M px; past that the spacer is clamped and
 * the last rows can't be scrolled to. And in Firefox a sticky header scrolls
 * away past about 8.95M px. Below this height nothing is scaled.
 */
export const MAX_SCROLL_HEIGHT = 8_900_000

/** Scroll distance at each end that maps 1:1, so the first and last rows sit exactly where they would without scaling. */
export const SCALED_SCROLL_EDGE = 100_000

/** A scroll step larger than this many viewports is a jump (scrollbar drag, programmatic scroll), not a wheel step. */
const JUMP_VIEWPORTS = 2
/** Floor for the jump threshold, so a small viewport still scrolls 1:1 under a fast wheel. */
const MIN_JUMP_PX = 2000

export interface ScaledScrollMetrics {
  /** How much taller the list is than the rendered content (list height - MAX_SCROLL_HEIGHT). */
  extra: number
  /** The scroll element's real max scrollTop. */
  maxScroll: number
}

export function getEdge(maxScroll: number) {
  return Math.min(SCALED_SCROLL_EDGE, maxScroll / 4)
}

/**
 * The canonical shift for a real scrollTop: how far the list is moved up
 * (list offset = scrollTop + shift). 0 near the top, `extra` near the bottom,
 * linear in between, so the scrollbar thumb still tells where you are.
 */
export function getScrollShift(
  scrollTop: number,
  { extra, maxScroll }: ScaledScrollMetrics,
) {
  if (extra <= 0 || maxScroll <= 0) return 0
  const edge = getEdge(maxScroll)
  const t = (scrollTop - edge) / (maxScroll - 2 * edge)
  return Math.round(extra * Math.min(1, Math.max(0, t)))
}

/** Inverse of `scrollTop + getScrollShift(scrollTop)`: the real scrollTop that shows a list offset. */
export function getScrollTopForOffset(
  offset: number,
  metrics: ScaledScrollMetrics,
) {
  const { extra, maxScroll } = metrics
  if (extra <= 0 || maxScroll <= 0) return offset
  const edge = getEdge(maxScroll)
  let top: number
  if (offset <= edge) top = offset
  else if (offset >= maxScroll - edge + extra) top = offset - extra
  else {
    const k = extra / (maxScroll - 2 * edge)
    top = (offset + k * edge) / (1 + k)
  }
  return Math.round(Math.min(maxScroll, Math.max(0, top)))
}

/** The least scroll step that is a jump. */
export function getJumpThreshold(clientHeight: number) {
  return Math.max(JUMP_VIEWPORTS * clientHeight, MIN_JUMP_PX)
}

/**
 * The scroll box with its positions as list offsets, for the virtualizer to
 * read and write while the list is scaled. Its own positions stop at
 * `MAX_SCROLL_HEIGHT`. Passing the shift as the virtualizer's `scrollMargin`
 * instead makes it lay out every row again each time the shift moves.
 */
export function toListElement(
  element: HTMLElement,
  getShift: () => number,
  getExtra: () => number,
) {
  // Around an empty object: a proxy may not change a property that is fixed on
  // its own target, and tests fix an element's sizes.
  return new Proxy({} as HTMLElement, {
    get(_target, key) {
      if (key === "scrollTop") return element.scrollTop + getShift()
      if (key === "scrollHeight") return element.scrollHeight + getExtra()
      if (key === "scrollTo")
        return ({ top = 0, ...options }: ScrollToOptions) =>
          element.scrollTo({ ...options, top: top - getShift() })
      const value: unknown = Reflect.get(element, key, element)
      return typeof value === "function" ? value.bind(element) : value
    },
    has: (_target, key) => key in element,
  })
}
