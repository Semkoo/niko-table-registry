import { untrack } from "svelte"
import type { Updater } from "@tanstack/svelte-table"

/**
 * One slice of table state, held by a `$bindable` prop.
 *
 * - Bound with `bind:`: the page's value, also when it is changed in place.
 *   The page has the last word: a function binding may keep its own value.
 * - Not bound, or `undefined`: the table's own, which starts at `initial`, and
 *   goes back there when the page had a value of its own before `undefined`.
 *   After a value that the table set, it stays: Svelte also shows `undefined`
 *   when a spread changes, and the two cannot be told apart.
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
  /** The last value the prop had. */
  let seen: T | undefined
  const look = () => {
    if (bound() !== undefined) seen = current
    else {
      if (seen !== undefined && !isSame(seen, own)) own = initial
      seen = undefined
    }
  }
  $effect.pre(() => {
    void current
    untrack(look)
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
      seen = untrack(() => (bound() === undefined ? undefined : current))
      onSet(next)
    },
  }
}

/** The same content: a bound `$state` hands back a proxy, not what was set. */
export function isSame(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false
  if (a instanceof Date && b instanceof Date) return Object.is(+a, +b)
  const hasItems = (value: object) =>
    value instanceof Map || value instanceof Set
  // Their items are no keys: without this, any two would be the same.
  if (hasItems(a) || hasItems(b)) {
    return (
      hasItems(a) &&
      hasItems(b) &&
      isSame([...(a as Set<unknown>)], [...(b as Set<unknown>)])
    )
  }
  const [from, to] = [a, b] as Record<string, unknown>[]
  const keys = Object.keys(from!)
  return (
    keys.length === Object.keys(to!).length &&
    keys.every(key => key in to! && isSame(from![key], to![key]))
  )
}
