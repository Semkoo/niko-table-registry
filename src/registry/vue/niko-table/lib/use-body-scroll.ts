import { watch } from "vue"
import { createScrollHandler, type ScrollEvent } from "./create-scroll-handler"
import { useDataTable } from "./use-data-table"

export interface BodyScrollProps {
  /** How near the bottom counts as the bottom, in pixels. */
  scrollThreshold?: number
  onScroll?: (event: ScrollEvent) => void
  onScrolledTop?: () => void
  onScrolledBottom?: () => void
}

/** A body's `@scroll`, `@scrolled-top` and `@scrolled-bottom`. */
export function useBodyScroll(props: BodyScrollProps) {
  const { scrollContainer } = useDataTable()
  watch(
    () => ({
      box: scrollContainer.value,
      onScroll: props.onScroll,
      onScrolledTop: props.onScrolledTop,
      onScrolledBottom: props.onScrolledBottom,
      scrollThreshold: props.scrollThreshold,
    }),
    ({ box, ...options }, _, onStop) => {
      const { onScroll, onScrolledTop, onScrolledBottom } = options
      if (!box || !(onScroll || onScrolledTop || onScrolledBottom)) return
      const handler = createScrollHandler(options)
      box.addEventListener("scroll", handler, { passive: true })
      onStop(() => box.removeEventListener("scroll", handler))
    },
    // At once too: a body behind a `v-if` comes after its box.
    { flush: "post", immediate: true },
  )
}
