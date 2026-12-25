import { onMounted, onWatcherCleanup, ref, shallowRef, watch } from "vue"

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
  const data = shallowRef<Output>()
  const error = shallowRef<string>()
  const isFetching = ref(true)
  const attempt = ref(0)
  let changedAt = -PAUSE_MS

  // In the browser only: a server would not wait for the answer.
  onMounted(() => {
    watch(
      // As text, so the same question in a new object asks nothing.
      [() => JSON.stringify(input()), attempt],
      async () => {
        const controller = new AbortController()
        const { signal } = controller
        onWatcherCleanup(() => controller.abort())

        isFetching.value = true
        const isBurst = performance.now() - changedAt < PAUSE_MS
        changedAt = performance.now()
        try {
          if (isBurst) await new Promise(r => setTimeout(r, PAUSE_MS))
          if (signal.aborted) return
          const answer = await load(input(), signal)
          if (signal.aborted) return
          data.value = answer
          error.value = undefined
        } catch (reason) {
          if (signal.aborted) return
          error.value =
            reason instanceof Error ? reason.message : String(reason)
        }
        isFetching.value = false
      },
      { immediate: true },
    )
  })

  return { data, error, isFetching, retry: () => attempt.value++ }
}
