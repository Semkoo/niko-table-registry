import { flushSync } from "svelte"

/** `$state` for tests, whose own files are not compiled by Svelte. */
export function box<T>(initial: T) {
  let value = $state(initial)
  return {
    get value() {
      return value
    },
    set value(next: T) {
      value = next
    },
  }
}

export function rawBox<T>(initial: T) {
  let value = $state.raw(initial)
  return {
    get value() {
      return value
    },
    set value(next: T) {
      value = next
    },
  }
}

/** Each value an effect sees, until now. */
export function watched<T>(read: () => T) {
  const seen: T[] = []
  $effect.root(() => {
    $effect(() => void seen.push(read()))
  })
  flushSync()
  return () => {
    flushSync()
    return seen
  }
}

/** "Save on each edit" of the persistence-grid page. */
export function saveOnEdit(
  changes: { readonly dirtyRowIds: ReadonlySet<string>; isDirty: boolean },
  save: () => Promise<void>,
) {
  let lastSave = Promise.resolve()
  async function saveNext() {
    if (changes.isDirty) await save()
  }
  return $effect.root(() => {
    $effect(() => {
      if (!changes.dirtyRowIds.size) return
      const timer = setTimeout(() => (lastSave = lastSave.then(saveNext)), 800)
      return () => clearTimeout(timer)
    })
  })
}
