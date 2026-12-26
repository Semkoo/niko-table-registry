<script lang="ts" module>
  import type { DragDropManager } from "@dnd-kit/dom"

  /** dnd-kit's manager, for a test to send its events. */
  export const drag = {} as { manager: DragDropManager }
</script>

<script lang="ts">
  import { getDragDropManager } from "@dnd-kit/svelte"

  drag.manager = getDragDropManager() as DragDropManager
</script>
