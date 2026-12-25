<script lang="ts">
  /** A row of `TableDndList`. Put a `TableDndListHandle` in it to drag it by. */
  import { SortableKeyboardPlugin } from "@dnd-kit/dom/sortable"
  import { createSortable } from "@dnd-kit/svelte/sortable"
  import { setContext } from "svelte"
  import type { HTMLAttributes } from "svelte/elements"
  import { pastTheMiddle } from "../lib/dnd-collision.js"
  import { dndHandleKey, type DndHandle } from "../lib/dnd-list.js"
  import { keepRaised } from "../lib/keep-raised.svelte.js"

  let {
    rowId,
    index,
    children,
    ...props
  }: HTMLAttributes<HTMLDivElement> & {
    /** Names the row in its list. It has to be the row's key too. */
    rowId: string
    /** Its place in the list, from 0. */
    index: number
  } = $props()

  const sortable = createSortable({
    get id() {
      return rowId
    },
    get index() {
      return index
    },
    collisionDetector: pastTheMiddle("y"),
    plugins: [SortableKeyboardPlugin],
  })
  keepRaised(sortable.sortable, () => index)
  setContext<DndHandle>(dndHandleKey, sortable.attachHandle)
</script>

<div {...props} role="listitem" tabindex="-1" {@attach sortable.attach}>
  {@render children?.()}
</div>
