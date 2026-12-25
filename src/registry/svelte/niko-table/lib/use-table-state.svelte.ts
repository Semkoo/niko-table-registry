import { untrack } from "svelte"
import type { Updater } from "@tanstack/svelte-table"

/**
 * One slice of table state, held by a `$bindable` prop.
 *
 * - Bound with `bind:`: the page's value, also when it is changed in place.
 *   The page has the last word: a function binding may keep its own value.
 * - Not bound, or `undefined`: the table's own, which starts at `initial`.
 *
 * `onSet` runs after each set, with the value that was asked for.
 */
export function useTableState<T>(
  bound: () => T | undefined,
  assign: (value: T) => void,
  initial: T,
  onSet: (value: T) => void,
) {
  // Not only the prop: that forgets what was assigned to it each time a
  // `{...spread}` on the root changes.
  let own = $state.raw(initial)
  // A snapshot, so an edit in place is a new value for the table, which
  // compares by identity.
  const current = $derived.by(() => {
    const value = bound()
    return value === undefined ? own : ($state.snapshot(value) as T)
  })
  return {
    get current() {
      return current
    },
    set(updater: Updater<T>) {
      const last = untrack(() => current)
      const next =
        typeof updater === "function"
          ? (updater as (old: T) => T)(last)
          : updater
      if (next === last) return
      own = next
      assign(next)
      onSet(next)
    },
  }
}
