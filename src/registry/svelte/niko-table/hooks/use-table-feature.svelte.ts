import { getContext, untrack } from "svelte"
import type { FeatureRequirements } from "../config/feature-detection.js"

/** `DataTableRoot` sets this: turn on what a piece needs. */
export const requireFeaturesKey = Symbol("niko-table-features")
export type RequireFeatures = (requirements: FeatureRequirements) => void

/**
 * Turns on the features this component needs. Call it while the component is
 * set up. Outside a `DataTableRoot` it does nothing: there the table is your
 * own.
 *
 * @example
 * useTableFeature({ enablePagination: true })
 */
export function useTableFeature(requirements: FeatureRequirements) {
  const turnOn = getContext<RequireFeatures | undefined>(requireFeaturesKey)
  untrack(() => turnOn?.(requirements))
}
