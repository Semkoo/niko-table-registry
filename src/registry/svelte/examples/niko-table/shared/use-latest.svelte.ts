import { untrack } from "svelte"

/** Changes that come faster than this wait for a pause. */
const PAUSE_MS = 300

/**
 * Loads again each time `input` changes, and only shows the newest answer: a
 * new load aborts the one before it, and an answer that still comes is dropped.
 *
 * The first change asks at once. More in a row, such as typing, wait for a
 * pause. `data` stays while the next answer is on its way.
 */
export function useLatest<Input, Output>(
  input: () => Input,
  load: (input: Input, signal: AbortSignal) => Promise<Output>,
) {
  let data = $state.raw<Output>()
  let error = $state.raw<string>()
  let isFetching = $state(true)
  let attempt = $state(0)
  let changedAt = -PAUSE_MS
  // As text, so the same question in a new object asks nothing.
  const question = $derived(JSON.stringify(input()))

  async function ask(signal: AbortSignal) {
    isFetching = true
    const isBurst = performance.now() - changedAt < PAUSE_MS
    changedAt = performance.now()
    try {
      if (isBurst) await new Promise(next => setTimeout(next, PAUSE_MS))
      if (signal.aborted) return
      const answer = await load(input(), signal)
      if (signal.aborted) return
      data = answer
      error = undefined
    } catch (reason) {
      if (signal.aborted) return
      error = reason instanceof Error ? reason.message : String(reason)
    }
    isFetching = false
  }

  // An effect runs in the browser only: a server would not wait for the answer.
  $effect(() => {
    void question
    void attempt
    const controller = new AbortController()
    untrack(() => void ask(controller.signal))
    return () => controller.abort()
  })

  return {
    get data() {
      return data
    },
    get error() {
      return error
    },
    get isFetching() {
      return isFetching
    },
    retry: () => void attempt++,
  }
}
