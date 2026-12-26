<script lang="ts">
  /**
   * A `TableHead` to drag to another place among the columns. Not while it is
   * pinned: the pinned columns have an order of their own.
   */
  import type { ComponentProps } from "svelte"
  import { createSortable } from "@dnd-kit/svelte/sortable"
  import { TableHead } from "#lib/components/ui/table/index.js"
  import { cn } from "#lib/utils.js"
  import { pastTheMiddle } from "../lib/dnd-collision.js"
  import type { DragHead } from "../lib/drag.js"
  import { cancelWhenGone, keepRaised } from "../lib/keep-raised.svelte.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"

  let {
    "data-col-id": columnId,
    class: className,
    children,
    ...props
  }: ComponentProps<DragHead> = $props()

  const context = useDataTable()
  const isFixed = $derived(!!context.table.getColumn(columnId)?.getIsPinned?.())
  const index = $derived([...context.layout.columns.keys()].indexOf(columnId))

  cancelWhenGone(() => columnId)
  const sortable = createSortable({
    get id() {
      return columnId
    },
    get index() {
      return index
    },
    get disabled() {
      return isFixed
    },
    collisionDetector: pastTheMiddle("x"),
    // Not the one that moves the elements by itself: the table draws the new
    // order.
    plugins: [],
    // dnd-kit would run it on the dragged content too, and lose its place.
    transition: null,
  })
  keepRaised(sortable.sortable, () => index)
</script>

<!-- `role`: dnd-kit would make it a button, and a button names no column. -->
<TableHead
  {...props}
  role="columnheader"
  data-col-id={columnId}
  tabindex={isFixed ? undefined : 0}
  aria-roledescription={isFixed ? undefined : "draggable"}
  class={cn(
    "whitespace-nowrap",
    !isFixed &&
      "cursor-grab focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset",
    className,
  )}
  {@attach isFixed ? undefined : sortable.attachTarget}
  {@attach isFixed ? undefined : sortable.attachHandle}
>
  <!-- What moves is the content, as large as the head, over its padding. Firefox
       and Safari put an empty cell in the place of a cell that leaves its row,
       which shifts every column. -->
  <div
    class="-mx-2 min-h-10 content-center px-2 has-[[role=checkbox]]:mr-0 has-[[role=checkbox]]:pr-0 data-dnd-dragging:bg-muted data-dnd-dragging:opacity-80"
    {@attach isFixed ? undefined : sortable.attach}
  >
    {@render children?.()}
  </div>
</TableHead>
