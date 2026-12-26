import { nextTick, shallowRef, toRaw, watch, type ShallowRef } from "vue"
import type { Updater } from "@tanstack/vue-table"

/**
 * A new object with the same content, so what is keyed on identity updates. The
 * list of rules in a global filter is keyed on too.
 */
function copy<T>(value: T): T {
  if (Array.isArray(value)) return [...value] as T
  if (!value || typeof value !== "object") return value
  return "filters" in value && Array.isArray(value.filters)
    ? { ...value, filters: [...value.filters] }
    : { ...value }
}

/**
 * One slice of table state that may be bound with `v-model`.
 *
 * - Not bound: it is the table's own, and `emit` only tells who listens.
 * - Bound: it follows the parent's value, also when that is changed in place.
 *   A set shows at once, so two in one tick build on each other; if the parent
 *   has not taken it by the next tick, the parent's value is back.
 */
export function useTableState<T>(
  bound: () => T | undefined,
  emit: (value: T) => void,
  initial: T,
): [state: Readonly<ShallowRef<T>>, set: (updater: Updater<T>) => void] {
  // `toRaw`: a parent's `ref()` hands our own object back as a proxy, which
  // would look like a new value and be slow to read.
  let seen = toRaw(bound())
  const state = shallowRef(seen ?? initial) as ShallowRef<T>

  watch(
    bound,
    value => {
      // Not bound, or no longer: `undefined` clears it.
      if (value === undefined) {
        if (seen !== undefined) state.value = initial
        seen = undefined
        return
      }
      const next = toRaw(value)
      state.value = next === seen ? copy(next) : next
      seen = next
    },
    { deep: true },
  )

  const set = (updater: Updater<T>) => {
    const next =
      typeof updater === "function"
        ? (updater as (old: T) => T)(state.value)
        : updater
    if (next === state.value) return
    state.value = next
    emit(next)
    if (bound() === undefined) return
    void nextTick(() => {
      const kept = toRaw(bound())
      if (kept !== undefined && kept !== next && state.value === next) {
        state.value = kept
      }
    })
  }

  return [state, set]
}
