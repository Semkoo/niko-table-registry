import { computed, toValue, type MaybeRefOrGetter } from "vue"

/**
 * The same array for as long as it holds the same values. A list whose
 * `model-value` is a new array highlights its first choice again, so new rows
 * would take away the place of someone who moves through it by keyboard.
 */
export function useStableList(values: MaybeRefOrGetter<Iterable<string>>) {
  return computed<string[]>(last => {
    const next = [...toValue(values)]
    return last?.length === next.length && last.every((v, i) => v === next[i])
      ? last
      : next
  })
}
