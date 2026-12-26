<script lang="ts">
  /** A menu in the menu: a `RowMenuSubTrigger` and a `RowMenuSubContent`. */
  import type { ComponentProps } from "svelte"
  import { ContextMenuSub } from "#lib/components/ui/context-menu/index.js"
  import { DropdownMenuSub } from "#lib/components/ui/dropdown-menu/index.js"
  import { useRowMenuSurface } from "../hooks/row-menu.svelte.js"

  let props: ComponentProps<typeof DropdownMenuSub> = $props()

  const surface = useRowMenuSurface()
  const Piece = $derived(
    surface.current === "context" ? ContextMenuSub : DropdownMenuSub,
  )
</script>

<Piece {...props} />
