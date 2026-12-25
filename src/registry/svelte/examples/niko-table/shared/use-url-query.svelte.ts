import { onMount } from "svelte"

/** Changes that follow each other faster than this are one step back. */
const STEP_MS = 1000

/**
 * The query of the address bar, such as `page=2&search=pro`, in `current`. Set
 * it, and the address follows. For an app without a router of its own: in
 * SvelteKit, use the one from the docs, on `page.url` and `goto`.
 *
 * It is empty until the component is mounted, so that a page made on a server
 * starts the same in the browser.
 */
export function useUrlQuery(
  /** "push" adds a step for the back button; "replace" adds none. */
  history: "push" | "replace" = "replace",
): { current: string } {
  let query = $state.raw("")
  /** What the address held when it was last read or written. */
  let known = ""
  let timer: ReturnType<typeof setTimeout> | undefined
  let changedAt = -STEP_MS

  function read() {
    const found = new URLSearchParams(location.search).toString()
    // A jump to a heading is a `popstate` too: keep what is not written yet.
    if (found === known) return
    changedAt = -STEP_MS
    query = known = found
  }

  function write(isStep: boolean) {
    const url = new URL(location.href)
    const before = new URLSearchParams(known)
    const after = new URLSearchParams(query)
    // Only what changed here: another table may have written its own part.
    for (const name of new Set([...before.keys(), ...after.keys()])) {
      const value = after.get(name)
      if (value === before.get(name)) continue
      if (value === null) url.searchParams.delete(name)
      else url.searchParams.set(name, value)
    }
    known = query
    if (url.href === location.href) return
    const method = isStep ? "pushState" : "replaceState"
    window.history[method](window.history.state, "", url)
  }

  onMount(() => {
    read()
    addEventListener("popstate", read)
    return () => {
      clearTimeout(timer)
      removeEventListener("popstate", read)
    }
  })

  return {
    get current() {
      return query
    },
    set current(next) {
      if (next === query) return
      query = next
      // A server has no address bar to write to.
      if (typeof window === "undefined") return
      const now = performance.now()
      const isStep = history === "push" && now - changedAt >= STEP_MS
      changedAt = now
      clearTimeout(timer)
      // After a pause: Safari throws after 100 writes in 30 seconds.
      timer = setTimeout(write, 200, isStep)
    },
  }
}

/** One value in the query, `""` when it is not there. */
export function useUrlParam(
  query: { current: string },
  name: string,
): { current: string } {
  return {
    get current() {
      return new URLSearchParams(query.current).get(name) ?? ""
    },
    set current(value) {
      const params = new URLSearchParams(query.current)
      if (value) params.set(name, value)
      else params.delete(name)
      query.current = params.toString()
    },
  }
}
