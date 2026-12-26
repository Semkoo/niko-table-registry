/**
 * Svelte stops drawing when two items of an `{#each}` have the same key. State
 * from a URL, or rows from a server, can repeat one: these make them differ.
 */

/** The items with a key that no earlier one has. */
export function uniqueBy<T>(
  items: readonly T[],
  keyOf: (item: T) => unknown,
): T[] {
  const seen = new Set<unknown>()
  return items.filter(item => {
    const key = keyOf(item)
    return !seen.has(key) && seen.add(key)
  })
}

/** The keys, where a repeated one gets a longer name. The same each time. */
export function uniqueKeys(keys: string[]): string[] {
  const seen = new Set(keys)
  if (seen.size === keys.length) return keys
  const used = new Set<string>()
  return keys.map(key => {
    let own = key
    // Not a name that a later one has of its own.
    while (used.has(own) || (own !== key && seen.has(own))) own += "~"
    used.add(own)
    return own
  })
}
