/**
 * Rounds away floating-point noise, like 0.30000000000000004. 15 digits: a
 * double holds that many exactly, so real values stay as they are.
 */
export const cleanNumber = (value: number) => Number(value.toPrecision(15))
const clean = cleanNumber

/**
 * The bounds and step of a range filter's slider. With no `step`, picks one
 * from the range's size. Bounds read from the data (`fromData`) widen
 * outward to whole steps: a slider only moves along `min + n * step`, so
 * with data from 35 to 2499 and a step of 50 the top stop is 2485, and once
 * a thumb leaves 2499 the arrows and a drag never reach it again, which
 * drops the largest rows from the filter. Bounds set by hand stay as set.
 */
export function getSliderRange({
  min,
  max,
  step,
  fromData,
}: {
  min: number
  max: number
  step?: number
  fromData: boolean
}) {
  const size = max - min
  const resolvedStep =
    step ??
    (size <= 20 ? 1 : size <= 100 ? Math.ceil(size / 20) : Math.ceil(size / 50))
  if (!fromData) return { min, max, step: resolvedStep }
  return {
    // Clean before rounding too: 0.3 / 0.1 is 2.9999999999999996.
    min: clean(Math.floor(clean(min / resolvedStep)) * resolvedStep),
    max: clean(Math.ceil(clean(max / resolvedStep)) * resolvedStep),
    step: resolvedStep,
  }
}
