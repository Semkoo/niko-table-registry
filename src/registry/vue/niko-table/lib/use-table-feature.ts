import {
  getCurrentInstance,
  inject,
  type ComponentCustomOptions,
  type InjectionKey,
} from "vue"
import type { FeatureRequirements } from "../config/feature-detection"

/** `DataTableRoot` provides this: turn on what a piece needs. */
export const requireFeaturesKey: InjectionKey<
  (requirements: FeatureRequirements) => void
> = Symbol("niko-table-features")

/**
 * Turns on the features this component lists in
 * `defineOptions({ tableFeatures: { … } })`. Call it in setup. Outside a
 * `DataTableRoot` it does nothing: there the table is your own.
 */
export function useTableFeature() {
  const type = getCurrentInstance()?.type as ComponentCustomOptions | undefined
  const requirements = type?.tableFeatures
  if (requirements) inject(requireFeaturesKey, undefined)?.(requirements)
}
