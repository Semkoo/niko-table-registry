<script lang="ts">
  /** What a `RowMenuSub` opens. */
  import type { ComponentProps } from "svelte"
  import { ContextMenuSubContent } from "#lib/components/ui/context-menu/index.js"
  import { DropdownMenuSubContent } from "#lib/components/ui/dropdown-menu/index.js"
  import { useRowMenuSurface } from "../hooks/row-menu.svelte.js"

  let props: ComponentProps<typeof DropdownMenuSubContent> = $props()

  const surface = useRowMenuSurface()
  const Piece = $derived(
    surface.current === "context"
      ? ContextMenuSubContent
      : DropdownMenuSubContent,
  )
</script>

<Piece {...props} />
