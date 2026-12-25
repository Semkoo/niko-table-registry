import { computed, onBeforeUnmount, onMounted, ref, watch, type Ref } from "vue"

/**
 * The address bar's query, such as `page=2&search=pro`, as a ref. For an app
 * without a router.
 *
 * It is empty until the component is mounted, so that a page made on a server
 * starts the same in the browser. With a router, make the ref from its route.
 */
export function useUrlQuery(
  /** "push" adds a step for the back button; "replace" adds none. */
  history: "push" | "replace" = "replace",
): Ref<string> {
  const query = ref("")
  let timer: ReturnType<typeof setTimeout> | undefined

  const inAddressBar = () => new URLSearchParams(location.search).toString()
  const read = () => {
    clearTimeout(timer)
    query.value = inAddressBar()
  }
  const write = () => {
    const url = new URL(location.href)
    url.search = query.value
    window.history[`${history}State`](window.history.state, "", url)
  }

  onMounted(() => {
    read()
    addEventListener("popstate", read)
  })
  onBeforeUnmount(() => {
    clearTimeout(timer)
    removeEventListener("popstate", read)
  })

  watch(query, value => {
    clearTimeout(timer)
    // After a pause: Safari throws after 100 writes in 30 seconds.
    if (value !== inAddressBar()) timer = setTimeout(write, 200)
  })

  return query
}

/** One value in the query, `""` when it is not there. */
export function useUrlParam(query: Ref<string>, name: string) {
  return computed({
    get: () => new URLSearchParams(query.value).get(name) ?? "",
    set(value) {
      const params = new URLSearchParams(query.value)
      if (value) params.set(name, value)
      else params.delete(name)
      query.value = params.toString()
    },
  })
}
