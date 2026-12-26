import {
  createScrollHandler,
  type ScrollEvent,
} from "../lib/create-scroll-handler.js"
import { useDataTable } from "./use-data-table.svelte.js"

export interface BodyScrollProps {
  /** How near the bottom counts as the bottom, in pixels. */
  scrollThreshold?: number
  onScroll?: (event: ScrollEvent) => void
  onScrolledTop?: () => void
  onScrolledBottom?: () => void
}

/** A body's `onScroll`, `onScrolledTop` and `onScrolledBottom`. */
export function useBodyScroll(props: () => BodyScrollProps) {
  const context = useDataTable()
  $effect(() => {
    const box = context.scrollContainer
    const options = props()
    const { onScroll, onScrolledTop, onScrolledBottom } = options
    if (!box || !(onScroll || onScrolledTop || onScrolledBottom)) return
    const handler = createScrollHandler(options)
    box.addEventListener("scroll", handler, { passive: true })
    return () => box.removeEventListener("scroll", handler)
  })
}
